import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import { AI_GUARD_CONFIG } from "./aiGuardConfig.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = "gemini-4-hydrogen";
const DB_DIR = process.env.VERCEL
  ? path.join("/tmp", "echox-data")
  : path.resolve(__dirname, "data");
const DB_FILE = path.join(DB_DIR, "echox-db.json");

let activeNimModel: string = AI_GUARD_CONFIG.defaultNimModel;
let activeSarvamSpeaker: string = AI_GUARD_CONFIG.defaultSarvamSpeaker;
let pauseAiCalls = false;

type RouteKind = "transcribe" | "extract" | "speak";
type ProviderKind = "sarvam_stt" | "nvidia_nim" | "sarvam_tts" | "gemini";

function getIstDateKey(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: AI_GUARD_CONFIG.resetTimeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

interface AiCallLogEntry {
  timestamp: string;
  userId: string;
  route: RouteKind;
  success: boolean;
}

interface RouteUsageBucket {
  callsToday: number;
  failuresToday: number;
  cacheHitsToday: number;
  globalMinuteTimestamps: number[];
  userMinuteTimestamps: Map<string, number[]>;
  userDailyCounts: Map<string, number>;
  inFlightUsers: Set<string>;
}

interface ProviderBreakerState {
  consecutiveFailures: number;
  circuitOpenUntil: number;
  retryAfterUntil: number;
}

interface CachedExtraction {
  expiresAt: number;
  value: {
    capture: ServerValidatedCapture;
    textEn: string;
    textTa: string;
  };
}

interface CachedSpeechAudio {
  expiresAt: number;
  value: {
    audioBase64: string;
    mimeType: string;
  };
}

function createRouteBucket(): RouteUsageBucket {
  return {
    callsToday: 0,
    failuresToday: 0,
    cacheHitsToday: 0,
    globalMinuteTimestamps: [],
    userMinuteTimestamps: new Map<string, number[]>(),
    userDailyCounts: new Map<string, number>(),
    inFlightUsers: new Set<string>(),
  };
}

function createBreaker(): ProviderBreakerState {
  return {
    consecutiveFailures: 0,
    circuitOpenUntil: 0,
    retryAfterUntil: 0,
  };
}

const aiControlState = {
  istDate: getIstDateKey(),
  routes: {
    transcribe: createRouteBucket(),
    extract: createRouteBucket(),
    speak: createRouteBucket(),
  } as Record<RouteKind, RouteUsageBucket>,
  breakers: {
    sarvam_stt: createBreaker(),
    nvidia_nim: createBreaker(),
    sarvam_tts: createBreaker(),
    gemini: createBreaker(),
  } as Record<ProviderKind, ProviderBreakerState>,
  extractCache: new Map<string, CachedExtraction>(),
  speakCache: new Map<string, CachedSpeechAudio>(),
  callLogs: [] as AiCallLogEntry[],
};

function getRouteLimits(route: RouteKind): {
  perUserMin: number;
  perUserDay: number;
  globalDay: number;
} {
  if (route === "transcribe") {
    return {
      perUserMin: AI_GUARD_CONFIG.transcribePerUserPerMinute,
      perUserDay: AI_GUARD_CONFIG.transcribePerUserPerDay,
      globalDay: AI_GUARD_CONFIG.transcribeGlobalPerDay,
    };
  }
  if (route === "speak") {
    return {
      perUserMin: AI_GUARD_CONFIG.speakPerUserPerMinute,
      perUserDay: AI_GUARD_CONFIG.speakPerUserPerDay,
      globalDay: AI_GUARD_CONFIG.speakGlobalPerDay,
    };
  }
  return {
    perUserMin: AI_GUARD_CONFIG.extractPerUserPerMinute,
    perUserDay: AI_GUARD_CONFIG.extractPerUserPerDay,
    globalDay: AI_GUARD_CONFIG.extractGlobalPerDay,
  };
}

function ensureIstDayFresh(now: Date = new Date()): void {
  const currentIst = getIstDateKey(now);
  if (aiControlState.istDate !== currentIst) {
    aiControlState.istDate = currentIst;
    for (const r of ["transcribe", "extract", "speak"] as RouteKind[]) {
      const b = aiControlState.routes[r];
      b.callsToday = 0;
      b.failuresToday = 0;
      b.cacheHitsToday = 0;
      b.userDailyCounts.clear();
    }
  }
}

function pruneMinuteWindow(timestamps: number[], nowMs: number): number[] {
  const cutoff = nowMs - 60_000;
  return timestamps.filter((ts) => ts > cutoff);
}

function parseRetryAfterMs(headerVal: string | null): number {
  if (!headerVal) return 0;
  const trimmed = headerVal.trim();
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 5 * 60_000);
  }
  const parsedDate = Date.parse(trimmed);
  if (Number.isFinite(parsedDate)) {
    const diff = parsedDate - Date.now();
    return diff > 0 ? Math.min(diff, 5 * 60_000) : 0;
  }
  return 0;
}

function isProviderAvailable(provider: ProviderKind, nowMs: number): boolean {
  const b = aiControlState.breakers[provider];
  return nowMs >= b.circuitOpenUntil && nowMs >= b.retryAfterUntil;
}

function recordProviderSuccess(
  route: RouteKind,
  provider: ProviderKind,
  userKey: string
): void {
  const b = aiControlState.breakers[provider];
  b.consecutiveFailures = 0;
  const entry: AiCallLogEntry = {
    timestamp: new Date().toISOString(),
    userId: userKey,
    route,
    success: true,
  };
  aiControlState.callLogs.push(entry);
  if (aiControlState.callLogs.length > 200) {
    aiControlState.callLogs.shift();
  }
  console.info(JSON.stringify({ event: "ai_call", ...entry }));
}

function recordProviderFailure(
  route: RouteKind,
  provider: ProviderKind,
  userKey: string,
  retryAfterHeader: string | null = null
): void {
  ensureIstDayFresh();
  aiControlState.routes[route].failuresToday += 1;
  const b = aiControlState.breakers[provider];
  const retryMs = parseRetryAfterMs(retryAfterHeader);
  if (retryMs > 0) {
    b.retryAfterUntil = Date.now() + retryMs;
  }
  b.consecutiveFailures += 1;
  if (b.consecutiveFailures >= AI_GUARD_CONFIG.circuitBreakerFailureThreshold) {
    b.circuitOpenUntil = Date.now() + AI_GUARD_CONFIG.circuitBreakerCooldownMs;
  }
  const entry: AiCallLogEntry = {
    timestamp: new Date().toISOString(),
    userId: userKey,
    route,
    success: false,
  };
  aiControlState.callLogs.push(entry);
  if (aiControlState.callLogs.length > 200) {
    aiControlState.callLogs.shift();
  }
  console.info(JSON.stringify({ event: "ai_call", ...entry }));
}

function recordRouteAttempt(route: RouteKind, userKey: string): void {
  const nowMs = Date.now();
  ensureIstDayFresh(new Date(nowMs));
  const bucket = aiControlState.routes[route];
  bucket.callsToday += 1;
  bucket.globalMinuteTimestamps = pruneMinuteWindow(
    bucket.globalMinuteTimestamps,
    nowMs
  );
  bucket.globalMinuteTimestamps.push(nowMs);
  const userMins = pruneMinuteWindow(
    bucket.userMinuteTimestamps.get(userKey) ?? [],
    nowMs
  );
  userMins.push(nowMs);
  bucket.userMinuteTimestamps.set(userKey, userMins);
  bucket.userDailyCounts.set(
    userKey,
    (bucket.userDailyCounts.get(userKey) ?? 0) + 1
  );
}

function isRouteRateLimited(
  route: RouteKind,
  userKey: string,
  nowMs: number
): boolean {
  ensureIstDayFresh(new Date(nowMs));
  const limits = getRouteLimits(route);
  const bucket = aiControlState.routes[route];
  if (bucket.callsToday >= limits.globalDay) {
    return true;
  }
  const userDaily = bucket.userDailyCounts.get(userKey) ?? 0;
  if (userDaily >= limits.perUserDay) {
    return true;
  }
  const recentUser = pruneMinuteWindow(
    bucket.userMinuteTimestamps.get(userKey) ?? [],
    nowMs
  );
  bucket.userMinuteTimestamps.set(userKey, recentUser);
  return recentUser.length >= limits.perUserMin;
}

function getNormalizedCacheKey(transcript: string): string {
  return transcript.toLowerCase().replace(/\s+/g, " ").trim();
}

function readExtractionCache(key: string): CachedExtraction["value"] | null {
  const nowMs = Date.now();
  const hit = aiControlState.extractCache.get(key);
  if (!hit) return null;
  if (hit.expiresAt <= nowMs) {
    aiControlState.extractCache.delete(key);
    return null;
  }
  return hit.value;
}

function writeExtractionCache(
  key: string,
  value: CachedExtraction["value"]
): void {
  const nowMs = Date.now();
  if (aiControlState.extractCache.size >= AI_GUARD_CONFIG.cacheMaxEntries) {
    for (const [k, entry] of aiControlState.extractCache.entries()) {
      if (entry.expiresAt <= nowMs) {
        aiControlState.extractCache.delete(k);
      }
    }
    if (aiControlState.extractCache.size >= AI_GUARD_CONFIG.cacheMaxEntries) {
      const oldestKey = aiControlState.extractCache.keys().next().value;
      if (oldestKey) aiControlState.extractCache.delete(oldestKey);
    }
  }
  aiControlState.extractCache.set(key, {
    expiresAt: nowMs + AI_GUARD_CONFIG.cacheTtlMs,
    value,
  });
}

function getSpeakCacheKey(
  text: string,
  languageCode: string,
  speaker: string
): string {
  return `${languageCode}::${speaker.trim().toLowerCase()}::${text.trim()}`;
}

function readSpeakCache(key: string): CachedSpeechAudio["value"] | null {
  const nowMs = Date.now();
  const hit = aiControlState.speakCache.get(key);
  if (!hit) return null;
  if (hit.expiresAt <= nowMs) {
    aiControlState.speakCache.delete(key);
    return null;
  }
  return hit.value;
}

function writeSpeakCache(
  key: string,
  value: CachedSpeechAudio["value"]
): void {
  const nowMs = Date.now();
  if (aiControlState.speakCache.size >= AI_GUARD_CONFIG.cacheMaxEntries) {
    for (const [k, entry] of aiControlState.speakCache.entries()) {
      if (entry.expiresAt <= nowMs) {
        aiControlState.speakCache.delete(k);
      }
    }
    if (aiControlState.speakCache.size >= AI_GUARD_CONFIG.cacheMaxEntries) {
      const oldestKey = aiControlState.speakCache.keys().next().value;
      if (oldestKey) aiControlState.speakCache.delete(oldestKey);
    }
  }
  aiControlState.speakCache.set(key, {
    expiresAt: nowMs + AI_GUARD_CONFIG.speakCacheTtlMs,
    value,
  });
}

const KEYWORD_EXTRACTION_PROMPT = `You extract order keywords (addressed person, items with quantity and unit, delivery or pickup, location, time in 24h HH:MM, notes) from a Tamil, English, or Tanglish transcript. Ignore small talk. Never invent a name, item, place, or time. Normalize item names to English (venum = want, ku = at/for, v2la = at home). List any missing essential field (items, fulfilment, and for delivery: location, and time) in "missing". Return JSON only with keys: addressed_person, items, fulfilment, location, time, notes, missing, confidence.

Few-shot examples:
1) Transcript: "Vanakkam anna, veetla ellarum nalla irukangala? Enaku 2 kg ponni arisi v2la 6 pm ku venum, Anna Nagar 3rd street"
Output: {"addressed_person":null,"items":[{"name":"ponni rice","qty":2,"unit":"kg"}],"fulfilment":"delivery","location":"Anna Nagar 3rd street","time":"18:00","notes":null,"missing":[],"confidence":0.95}

2) Transcript: "வணக்கம், இரண்டு காட்டன் பிளவுஸ் தைக்க வேண்டும், கடைக்கு வந்து வாங்கிக்கிறேன்"
Output: {"addressed_person":null,"items":[{"name":"cotton blouse stitching","qty":2,"unit":"pieces"}],"fulfilment":"pickup","location":null,"time":null,"notes":null,"missing":["time"],"confidence":0.92}

3) Transcript: "Ravi order ready, 4 pm kudukalam, button fix paniyachu"
Output: {"addressed_person":"Ravi","items":[{"name":"button fix","qty":null,"unit":null}],"fulfilment":"pickup","location":null,"time":"16:00","notes":"order ready","missing":[],"confidence":0.93}

4) Transcript: "Hey buddy, hope business is good. Need mixer jar coupler repaired and delivered by 5:30 PM"
Output: {"addressed_person":null,"items":[{"name":"mixer jar coupler repair","qty":1,"unit":"piece"}],"fulfilment":"delivery","location":null,"time":"17:30","notes":null,"missing":["location"],"confidence":0.9}`;

interface ServerKeywordItem {
  name: string;
  qty: number | null;
  unit: string | null;
}

interface ServerValidatedCapture {
  addressed_person: string | null;
  items: ServerKeywordItem[];
  fulfilment: "delivery" | "pickup" | null;
  location: string | null;
  time: string | null;
  notes: string | null;
  missing: string[];
  confidence: number;
}

const SERVER_SYNONYM_GROUPS: string[][] = [
  ["rice", "arisi", "அரிசி", "ponni", "பொன்னி"],
  ["blouse", "பிளவுஸ்", "blouses"],
  ["shirt", "sattai", "சட்டை", "shirts"],
  ["skirt", "skirts", "pavadai", "பாவாடை"],
  ["uniform", "uniforms", "சீருடை", "seerudai"],
  ["saree", "sari", "சேலை", "podavai"],
  ["kurta", "குர்தா"],
  ["pant", "pants", "trouser", "பேண்ட்"],
  ["oil", "ennai", "எண்ணெய்", "gingelly", "நல்லெண்ணெய்"],
  ["dal", "dhal", "paruppu", "பருப்பு", "toor", "துவரம்"],
  ["coffee", "காபி", "காப்பி"],
  ["jaggery", "vellam", "வெல்லம்"],
  ["milk", "paal", "பால்"],
  ["sugar", "sakkara", "சர்க்கரை"],
  ["egg", "eggs", "muttai", "முட்டை"],
  ["bread", "bun"],
  ["stitch", "stitching", "thaikkanum", "thaiyal", "தைக்க", "தையல்", "தை"],
  ["alteration", "alter", "ஆல்டரேஷன்"],
  ["hem", "hemming", "oram", "ஓரம்"],
  ["fall", "falls", "pico"],
  ["piping", "பைப்பிங்"],
  ["button", "buttons", "பட்டன்"],
  ["collar", "காலர்"],
  ["zip", "zipper", "ஜிப்"],
  ["sleeve", "sleeves", "kai", "கை"],
  ["hook", "hooks", "ஹூக்"],
  ["repair", "fix", "pazhuthu", "பழுது", "seripannu", "சரி"],
  ["mixer", "mixie", "மிக்ஸி", "grinder", "jar", "ஜார்", "coupler", "கப்ளர்"],
  ["fan", "மின்விசிறி", "capacitor"],
  ["iron", "ironing", "press", "pressing", "அயர்னிங்"],
  ["pack", "packet", "packets", "பாக்கெட்"],
  ["tomato", "tomatoes", "thakkali", "தக்காளி"],
  ["onion", "onions", "vengayam", "வெங்காயம்"],
  ["potato", "urulaikizhangu", "உருளைக்கிழங்கு"],
  ["water", "thanni", "தண்ணீர்"],
  ["shoe", "shoes", "sandal", "chapal", "செருப்பு"],
  ["key", "keys", "saavi", "சாவி"],
  ["cycle", "bicycle", "சைக்கிள்"],
  ["phone", "mobile", "screen"],
  ["cotton", "காட்டன்"],
  ["silk", "pattu", "பட்டு"],
];

function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const inner = fenced ? fenced[1].trim() : trimmed;
  if (inner.startsWith("{") && inner.endsWith("}")) {
    return inner;
  }
  const firstBrace = inner.indexOf("{");
  const lastBrace = inner.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return inner.slice(firstBrace, lastBrace + 1);
  }
  return inner;
}

function itemMatchesTranscriptServer(itemName: string, transcript: string): boolean {
  const normTranscript = transcript.toLowerCase();
  const tokens = itemName
    .toLowerCase()
    .split(/[^a-z0-9\u0b80-\u0bff]+/)
    .filter((t) => t.length >= 2);
  if (tokens.length === 0) return false;

  for (const tok of tokens) {
    if (normTranscript.includes(tok)) {
      return true;
    }
    for (const group of SERVER_SYNONYM_GROUPS) {
      if (group.includes(tok) && group.some((syn) => normTranscript.includes(syn))) {
        return true;
      }
    }
  }
  return false;
}

function validateTimeServer(modelTime: unknown, transcript: string): string | null {
  const hhmmRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;
  if (typeof modelTime === "string" && hhmmRegex.test(modelTime.trim())) {
    return modelTime.trim();
  }
  const explicitMatch = transcript.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm|மணி)?\b/i);
  if (explicitMatch) {
    let hr = Number(explicitMatch[1]);
    const min = explicitMatch[2] ? Number(explicitMatch[2]) : 0;
    const meridiem = (explicitMatch[3] || "").toLowerCase();
    if (min >= 0 && min < 60 && hr >= 0 && hr <= 23) {
      if (meridiem === "pm" && hr < 12) hr += 12;
      if (meridiem === "am" && hr === 12) hr = 0;
      if (meridiem || hr >= 13) {
        return `${String(hr).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
      }
    }
  }
  return null;
}

function parseAndValidateCaptureServer(
  rawText: string,
  transcript: string
): {
  capture: ServerValidatedCapture;
  textEn: string;
  textTa: string;
} | null {
  let parsed: Record<string, unknown>;
  try {
    const cleaned = stripCodeFences(rawText);
    const val = JSON.parse(cleaned);
    if (!val || typeof val !== "object" || Array.isArray(val)) {
      return null;
    }
    parsed = val as Record<string, unknown>;
  } catch {
    return null;
  }

  if (!Array.isArray(parsed.items)) {
    return null;
  }

  const verifiedItems: ServerKeywordItem[] = [];
  for (const entry of parsed.items) {
    if (!entry || typeof entry !== "object") continue;
    const rec = entry as Record<string, unknown>;
    const name = typeof rec.name === "string" ? rec.name.trim() : "";
    if (!name || !itemMatchesTranscriptServer(name, transcript)) {
      continue;
    }
    const qty =
      typeof rec.qty === "number" && Number.isFinite(rec.qty) ? rec.qty : null;
    const unit =
      typeof rec.unit === "string" && rec.unit.trim() ? rec.unit.trim() : null;
    verifiedItems.push({ name, qty, unit });
  }

  const lower = transcript.toLowerCase();
  let fulfilment: "delivery" | "pickup" | null =
    parsed.fulfilment === "delivery" || parsed.fulfilment === "pickup"
      ? parsed.fulfilment
      : null;

  if (!fulfilment) {
    if (
      lower.includes("deliver") ||
      lower.includes("v2la") ||
      lower.includes("veetla") ||
      lower.includes("home") ||
      lower.includes("வீட்ல") ||
      lower.includes("டெலிவரி")
    ) {
      fulfilment = "delivery";
    } else if (
      lower.includes("pickup") ||
      lower.includes("pick up") ||
      lower.includes("collect") ||
      lower.includes("kadai") ||
      lower.includes("கடைக்கு")
    ) {
      fulfilment = "pickup";
    }
  }

  const addressedPerson =
    typeof parsed.addressed_person === "string" && parsed.addressed_person.trim()
      ? parsed.addressed_person.trim()
      : null;
  const location =
    typeof parsed.location === "string" && parsed.location.trim()
      ? parsed.location.trim()
      : null;
  const validatedTime = validateTimeServer(parsed.time, transcript);
  const notes =
    typeof parsed.notes === "string" && parsed.notes.trim()
      ? parsed.notes.trim()
      : null;
  const confidence =
    typeof parsed.confidence === "number" && Number.isFinite(parsed.confidence)
      ? Math.max(0, Math.min(1, parsed.confidence))
      : 0.85;

  const missingSet = new Set<string>();
  if (verifiedItems.length === 0) missingSet.add("items");
  if (!fulfilment) missingSet.add("fulfilment");
  if (fulfilment === "delivery" && !location) missingSet.add("location");
  if (!validatedTime) missingSet.add("time");

  const capture: ServerValidatedCapture = {
    addressed_person: addressedPerson,
    items: verifiedItems,
    fulfilment,
    location,
    time: validatedTime,
    notes,
    missing: Array.from(missingSet),
    confidence,
  };

  const itemsText =
    verifiedItems
      .map((it) => [it.qty, it.unit, it.name].filter(Boolean).join(" "))
      .join(", ") || transcript.trim().slice(0, 48);

  const textEn = [
    addressedPerson ? `${addressedPerson}:` : null,
    itemsText,
    fulfilment === "delivery"
      ? `delivery${location ? ` to ${location}` : ""}`
      : fulfilment === "pickup"
      ? "pickup"
      : null,
    validatedTime ? `at ${validatedTime}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const textTa = [
    addressedPerson ? `${addressedPerson}:` : null,
    itemsText,
    fulfilment === "delivery"
      ? `டெலிவரி${location ? ` (${location})` : ""}`
      : fulfilment === "pickup"
      ? "கடையில் பெறுதல்"
      : null,
    validatedTime ? `${validatedTime} மணிக்கு` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return { capture, textEn, textTa };
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function readDbFile(): Record<string, unknown> | null {
  try {
    if (!fs.existsSync(DB_FILE)) return null;
    const raw = fs.readFileSync(DB_FILE, "utf8");
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (typeof parsed.nimModel === "string" && parsed.nimModel.trim()) {
      activeNimModel = parsed.nimModel.trim();
    }
    if (typeof parsed.sarvamSpeaker === "string" && parsed.sarvamSpeaker.trim()) {
      activeSarvamSpeaker = parsed.sarvamSpeaker.trim();
    }
    if (typeof parsed.pauseAiCalls === "boolean") {
      pauseAiCalls = parsed.pauseAiCalls;
    }
    const savedUsage = parsed.aiUsage as Record<string, unknown> | undefined;
    if (savedUsage && savedUsage.istDate === getIstDateKey()) {
      for (const r of ["transcribe", "extract", "speak"] as RouteKind[]) {
        const sub = savedUsage[r] as Record<string, unknown> | undefined;
        if (sub && typeof sub === "object") {
          if (typeof sub.callsToday === "number") {
            aiControlState.routes[r].callsToday = Math.max(0, sub.callsToday);
          }
          if (typeof sub.failuresToday === "number") {
            aiControlState.routes[r].failuresToday = Math.max(0, sub.failuresToday);
          }
          if (typeof sub.cacheHitsToday === "number") {
            aiControlState.routes[r].cacheHitsToday = Math.max(0, sub.cacheHitsToday);
          }
        }
      }
    }
    return parsed;
  } catch {
    return null;
  }
}

function serializeAiUsageSnapshot() {
  return {
    istDate: aiControlState.istDate,
    transcribe: {
      callsToday: aiControlState.routes.transcribe.callsToday,
      failuresToday: aiControlState.routes.transcribe.failuresToday,
      cacheHitsToday: aiControlState.routes.transcribe.cacheHitsToday,
    },
    extract: {
      callsToday: aiControlState.routes.extract.callsToday,
      failuresToday: aiControlState.routes.extract.failuresToday,
      cacheHitsToday: aiControlState.routes.extract.cacheHitsToday,
    },
    speak: {
      callsToday: aiControlState.routes.speak.callsToday,
      failuresToday: aiControlState.routes.speak.failuresToday,
      cacheHitsToday: aiControlState.routes.speak.cacheHitsToday,
    },
  };
}

function writeDbFile(payload: Record<string, unknown>): void {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), "utf8");
  fs.renameSync(tmpFile, DB_FILE);
}

function persistAiUsageToDb(): void {
  try {
    const existing = readDbFile() ?? {};
    writeDbFile({
      ...existing,
      nimModel: activeNimModel,
      sarvamSpeaker: activeSarvamSpeaker,
      pauseAiCalls,
      aiUsage: serializeAiUsageSnapshot(),
    });
  } catch {
    // ignore background persistence failure
  }
}

readDbFile();

export function createApiApp(): express.Express {
  const app = express();
  app.use(express.json({ limit: "12mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, hasGeminiKey: Boolean(getGeminiClient()) });
  });

  async function callSarvamSttOnce(
    audioBuffer: Buffer,
    cleanMime: string,
    sarvamKey: string,
    langCodeParam: string,
    userKey: string
  ): Promise<{
    kind: "ok" | "empty" | "rate_limit_or_timeout" | "error";
    transcript?: string;
  }> {
    recordRouteAttempt("transcribe", userKey);
    try {
      const formData = new FormData();
      formData.append(
        "file",
        new Blob([new Uint8Array(audioBuffer)], { type: cleanMime }),
        cleanMime === "audio/wav" ? "order.wav" : "order.webm"
      );
      formData.append("model", AI_GUARD_CONFIG.sarvamSttModel);
      formData.append("mode", "codemix");
      formData.append("language_code", langCodeParam);

      const controller = new AbortController();
      const timer = setTimeout(
        () => controller.abort(),
        AI_GUARD_CONFIG.timeoutMs
      );
      const sarvamRes = await fetch(AI_GUARD_CONFIG.sarvamSttUrl, {
        method: "POST",
        headers: {
          "api-subscription-key": sarvamKey,
        },
        body: formData,
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (sarvamRes.status === 429) {
        recordProviderFailure(
          "transcribe",
          "sarvam_stt",
          userKey,
          sarvamRes.headers.get("retry-after")
        );
        persistAiUsageToDb();
        return { kind: "rate_limit_or_timeout" };
      }

      if (!sarvamRes.ok) {
        recordProviderFailure("transcribe", "sarvam_stt", userKey);
        persistAiUsageToDb();
        return { kind: "error" };
      }

      const sarvamData = (await sarvamRes.json()) as {
        transcript?: string;
      };
      const text = (sarvamData.transcript ?? "").trim();
      if (!text) {
        return { kind: "empty" };
      }
      recordProviderSuccess("transcribe", "sarvam_stt", userKey);
      persistAiUsageToDb();
      return { kind: "ok", transcript: text };
    } catch {
      recordProviderFailure("transcribe", "sarvam_stt", userKey);
      persistAiUsageToDb();
      return { kind: "rate_limit_or_timeout" };
    }
  }

  app.post("/api/transcribe", async (req, res) => {
    const {
      audioBase64,
      mimeType = "audio/wav",
      languageCode = "ta-IN",
      userId,
    } = req.body ?? {};

    if (!audioBase64 || typeof audioBase64 !== "string") {
      return res.status(400).json({ error: "Audio payload is required." });
    }

    if (pauseAiCalls) {
      return res.json({ transcript: "", engine: null, usedBackup: false });
    }

    const userKey =
      typeof userId === "string" && userId.trim()
        ? userId.trim()
        : req.ip || req.socket?.remoteAddress || "anonymous";

    const bucket = aiControlState.routes.transcribe;
    if (bucket.inFlightUsers.has(userKey)) {
      return res.json({
        transcript: "",
        engine: null,
        usedBackup: false,
        rateLimited: true,
      });
    }

    const nowMs = Date.now();
    if (isRouteRateLimited("transcribe", userKey, nowMs)) {
      return res.json({
        transcript: "",
        engine: null,
        usedBackup: false,
        rateLimited: true,
      });
    }

    bucket.inFlightUsers.add(userKey);
    try {
      const cleanedBase64 = audioBase64.includes(",")
        ? audioBase64.split(",")[1]
        : audioBase64;
      const cleanMime = String(mimeType).split(";")[0].trim() || "audio/wav";
      const toggleLang = languageCode === "en-IN" ? "en-IN" : "ta-IN";

      // 1. Sarvam Saaras v3: try auto language detection first; use Speak-in toggle if empty/inaccurate
      const sarvamKey = process.env.SARVAM_API_KEY?.trim();
      if (
        sarvamKey &&
        sarvamKey !== "MY_SARVAM_API_KEY" &&
        isProviderAvailable("sarvam_stt", nowMs)
      ) {
        const audioBuffer = Buffer.from(cleanedBase64, "base64");
        const autoAttempt = await callSarvamSttOnce(
          audioBuffer,
          cleanMime,
          sarvamKey,
          "unknown",
          userKey
        );
        if (autoAttempt.kind === "ok" && autoAttempt.transcript) {
          return res.json({
            transcript: autoAttempt.transcript,
            engine: "sarvam",
            usedBackup: false,
          });
        }
        // Only try Speak-in toggle if not 429/timeout and rate limit allows
        if (
          (autoAttempt.kind === "empty" || autoAttempt.kind === "error") &&
          isProviderAvailable("sarvam_stt", Date.now()) &&
          !isRouteRateLimited("transcribe", userKey, Date.now())
        ) {
          const toggleAttempt = await callSarvamSttOnce(
            audioBuffer,
            cleanMime,
            sarvamKey,
            toggleLang,
            userKey
          );
          if (toggleAttempt.kind === "ok" && toggleAttempt.transcript) {
            return res.json({
              transcript: toggleAttempt.transcript,
              engine: "sarvam",
              usedBackup: false,
            });
          }
        }
      }

      // 2. Fallback: Gemini audio transcription (same recording)
      const ai = getGeminiClient();
      if (
        ai &&
        isProviderAvailable("gemini", Date.now()) &&
        !isRouteRateLimited("transcribe", userKey, Date.now())
      ) {
        recordRouteAttempt("transcribe", userKey);
        try {
          const response = await ai.models.generateContent({
            model: "gemini-3.5-transcribe",
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType: cleanMime,
                    data: cleanedBase64,
                  },
                },
                {
                  text: `Transcribe this spoken shop order audio faithfully into plain text without commentary or formatting. The speaker may use ${
                    toggleLang === "ta-IN"
                      ? "Tamil, Tanglish (romanized Tamil), or English"
                      : "English, Tamil, or Tanglish"
                  }. Return only the spoken words.`,
                },
              ],
            },
          });

          const geminiText = (response.text ?? "").trim();
          if (geminiText) {
            recordProviderSuccess("transcribe", "gemini", userKey);
            persistAiUsageToDb();
            return res.json({
              transcript: geminiText,
              engine: "gemini",
              usedBackup: true,
            });
          }
        } catch {
          recordProviderFailure("transcribe", "gemini", userKey);
          persistAiUsageToDb();
        }
      }

      return res.json({ transcript: "", engine: null, usedBackup: false });
    } finally {
      bucket.inFlightUsers.delete(userKey);
    }
  });

  app.post("/api/speak", async (req, res) => {
    const {
      text,
      targetLanguageCode = "ta-IN",
      speaker,
      rateMode = "normal",
      userId,
    } = req.body ?? {};

    const cleanText = typeof text === "string" ? text.trim() : "";
    if (!cleanText || cleanText.length > AI_GUARD_CONFIG.speakMaxChars) {
      return res.json({ fallback: true });
    }

    if (pauseAiCalls) {
      return res.json({ fallback: true, reason: "paused" });
    }

    const resolvedLang = targetLanguageCode === "en-IN" ? "en-IN" : "ta-IN";
    const resolvedSpeaker =
      (typeof speaker === "string" && speaker.trim()) ||
      activeSarvamSpeaker ||
      AI_GUARD_CONFIG.defaultSarvamSpeaker;

    // Cache voice notes by text + language + speaker
    const speakCacheKey = getSpeakCacheKey(
      cleanText,
      resolvedLang,
      resolvedSpeaker
    );
    const cachedAudio = readSpeakCache(speakCacheKey);
    if (cachedAudio) {
      ensureIstDayFresh();
      aiControlState.routes.speak.cacheHitsToday += 1;
      persistAiUsageToDb();
      return res.json({
        audioBase64: cachedAudio.audioBase64,
        mimeType: cachedAudio.mimeType,
      });
    }

    const userKey =
      typeof userId === "string" && userId.trim()
        ? userId.trim()
        : req.ip || req.socket?.remoteAddress || "anonymous";

    const bucket = aiControlState.routes.speak;
    if (bucket.inFlightUsers.has(userKey)) {
      return res.json({ fallback: true, reason: "in_flight" });
    }

    const nowMs = Date.now();
    if (isRouteRateLimited("speak", userKey, nowMs)) {
      return res.json({ fallback: true, reason: "rate_limited" });
    }

    const sarvamKey = process.env.SARVAM_API_KEY?.trim();
    if (
      !sarvamKey ||
      sarvamKey === "MY_SARVAM_API_KEY" ||
      !isProviderAvailable("sarvam_tts", nowMs)
    ) {
      return res.json({ fallback: true });
    }

    bucket.inFlightUsers.add(userKey);
    recordRouteAttempt("speak", userKey);
    try {
      const controller = new AbortController();
      const timer = setTimeout(
        () => controller.abort(),
        AI_GUARD_CONFIG.timeoutMs
      );
      const ttsRes = await fetch(AI_GUARD_CONFIG.sarvamTtsUrl, {
        method: "POST",
        headers: {
          "api-subscription-key": sarvamKey,
          "Content-Type": "application/json",
        },
        signal: controller.signal,
        body: JSON.stringify({
          text: cleanText,
          target_language_code: resolvedLang,
          model: AI_GUARD_CONFIG.sarvamTtsModel,
          speaker: resolvedSpeaker,
          pace: rateMode === "slow" ? 0.85 : 1.0,
          speech_sample_rate: 24000,
        }),
      });
      clearTimeout(timer);

      if (ttsRes.status === 429) {
        recordProviderFailure(
          "speak",
          "sarvam_tts",
          userKey,
          ttsRes.headers.get("retry-after")
        );
        persistAiUsageToDb();
        return res.json({ fallback: true });
      }

      if (!ttsRes.ok) {
        recordProviderFailure("speak", "sarvam_tts", userKey);
        persistAiUsageToDb();
        return res.json({ fallback: true });
      }

      const data = (await ttsRes.json()) as { audios?: string[] };
      const audioBase64 = data?.audios?.[0]?.trim() || "";
      if (!audioBase64) {
        recordProviderFailure("speak", "sarvam_tts", userKey);
        persistAiUsageToDb();
        return res.json({ fallback: true });
      }

      recordProviderSuccess("speak", "sarvam_tts", userKey);
      persistAiUsageToDb();
      const payload = { audioBase64, mimeType: "audio/wav" };
      writeSpeakCache(speakCacheKey, payload);
      return res.json(payload);
    } catch {
      recordProviderFailure("speak", "sarvam_tts", userKey);
      persistAiUsageToDb();
      return res.json({ fallback: true });
    } finally {
      bucket.inFlightUsers.delete(userKey);
    }
  });

  app.get("/api/db/state", (_req, res) => {
    const db = readDbFile();
    if (!db) {
      return res.json({ initialized: false });
    }
    return res.json({ initialized: true, data: db });
  });

  app.post("/api/db/state", (req, res) => {
    const body = req.body;
    if (!body || typeof body !== "object" || !Array.isArray(body.shops)) {
      return res.status(400).json({ error: "Invalid database payload." });
    }
    try {
      if (typeof body.nimModel === "string" && body.nimModel.trim()) {
        activeNimModel = body.nimModel.trim();
      }
      if (typeof body.sarvamSpeaker === "string" && body.sarvamSpeaker.trim()) {
        activeSarvamSpeaker = body.sarvamSpeaker.trim();
      }
      writeDbFile({
        shops: body.shops,
        users: body.users ?? [],
        orders: body.orders ?? [],
        ledger: body.ledger ?? [],
        notifications: body.notifications ?? [],
        nimModel: activeNimModel,
        sarvamSpeaker: activeSarvamSpeaker,
        pauseAiCalls,
        aiUsage: serializeAiUsageSnapshot(),
        updatedAt: new Date().toISOString(),
      });
      return res.json({ ok: true });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Database write error";
      return res.status(500).json({ error: message });
    }
  });

  app.get("/api/ai/usage", (_req, res) => {
    const nowMs = Date.now();
    ensureIstDayFresh(new Date(nowMs));
    for (const r of ["transcribe", "extract", "speak"] as RouteKind[]) {
      aiControlState.routes[r].globalMinuteTimestamps = pruneMinuteWindow(
        aiControlState.routes[r].globalMinuteTimestamps,
        nowMs
      );
    }
    return res.json({
      istDate: aiControlState.istDate,
      pauseAiCalls,
      transcribe: {
        callsToday: aiControlState.routes.transcribe.callsToday,
        globalCap: AI_GUARD_CONFIG.transcribeGlobalPerDay,
        callsThisMinute:
          aiControlState.routes.transcribe.globalMinuteTimestamps.length,
        failuresToday: aiControlState.routes.transcribe.failuresToday,
        cacheHitsToday: aiControlState.routes.transcribe.cacheHitsToday,
        circuitOpen: !isProviderAvailable("sarvam_stt", nowMs),
      },
      extract: {
        callsToday: aiControlState.routes.extract.callsToday,
        globalCap: AI_GUARD_CONFIG.extractGlobalPerDay,
        callsThisMinute:
          aiControlState.routes.extract.globalMinuteTimestamps.length,
        failuresToday: aiControlState.routes.extract.failuresToday,
        cacheHitsToday: aiControlState.routes.extract.cacheHitsToday,
        circuitOpen: !isProviderAvailable("nvidia_nim", nowMs),
      },
      speak: {
        callsToday: aiControlState.routes.speak.callsToday,
        globalCap: AI_GUARD_CONFIG.speakGlobalPerDay,
        callsThisMinute:
          aiControlState.routes.speak.globalMinuteTimestamps.length,
        failuresToday: aiControlState.routes.speak.failuresToday,
        cacheHitsToday: aiControlState.routes.speak.cacheHitsToday,
        circuitOpen: !isProviderAvailable("sarvam_tts", nowMs),
      },
    });
  });

  app.post("/api/ai/pause", (req, res) => {
    const { paused } = req.body ?? {};
    if (typeof paused !== "boolean") {
      return res.status(400).json({ error: "paused boolean is required." });
    }
    pauseAiCalls = paused;
    persistAiUsageToDb();
    return res.json({ ok: true, pauseAiCalls });
  });

  async function callNvidiaNimOnce(
    transcript: string,
    uiLanguage: string,
    nvidiaKey: string,
    userKey: string
  ): Promise<{
    kind: "ok" | "rate_limit" | "timeout_or_error";
    content?: string;
  }> {
    recordRouteAttempt("extract", userKey);
    try {
      const controller = new AbortController();
      const timer = setTimeout(
        () => controller.abort(),
        AI_GUARD_CONFIG.timeoutMs
      );
      const nimRes = await fetch(AI_GUARD_CONFIG.nvidiaNimUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${nvidiaKey}`,
          "Content-Type": "application/json",
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: activeNimModel || AI_GUARD_CONFIG.defaultNimModel,
          messages: [
            { role: "system", content: KEYWORD_EXTRACTION_PROMPT },
            {
              role: "user",
              content: `UI language: ${uiLanguage}\nTranscript: ${transcript}`,
            },
          ],
          temperature: AI_GUARD_CONFIG.temperature,
          max_tokens: AI_GUARD_CONFIG.maxTokens,
        }),
      });
      clearTimeout(timer);

      if (nimRes.status === 429) {
        recordProviderFailure(
          "extract",
          "nvidia_nim",
          userKey,
          nimRes.headers.get("retry-after")
        );
        persistAiUsageToDb();
        return { kind: "rate_limit" };
      }

      if (!nimRes.ok) {
        recordProviderFailure("extract", "nvidia_nim", userKey);
        persistAiUsageToDb();
        return { kind: "timeout_or_error" };
      }

      const data = (await nimRes.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = data?.choices?.[0]?.message?.content ?? "";
      if (!content.trim()) {
        recordProviderFailure("extract", "nvidia_nim", userKey);
        persistAiUsageToDb();
        return { kind: "timeout_or_error" };
      }

      return { kind: "ok", content };
    } catch {
      recordProviderFailure("extract", "nvidia_nim", userKey);
      persistAiUsageToDb();
      return { kind: "timeout_or_error" };
    }
  }

  async function extractWithGeminiFallback(
    cleanTranscript: string,
    uiLanguage: string,
    userKey: string
  ): Promise<{
    capture: ServerValidatedCapture;
    textEn: string;
    textTa: string;
  } | null> {
    const ai = getGeminiClient();
    if (!ai || !isProviderAvailable("gemini", Date.now())) {
      return null;
    }

    recordRouteAttempt("extract", userKey);
    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `UI language: ${uiLanguage}\nTranscript: ${cleanTranscript}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction: KEYWORD_EXTRACTION_PROMPT,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              addressed_person: { type: Type.STRING, nullable: true },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    qty: { type: Type.NUMBER, nullable: true },
                    unit: { type: Type.STRING, nullable: true },
                  },
                  required: ["name", "qty", "unit"],
                },
              },
              fulfilment: { type: Type.STRING, nullable: true },
              location: { type: Type.STRING, nullable: true },
              time: { type: Type.STRING, nullable: true },
              notes: { type: Type.STRING, nullable: true },
              missing: { type: Type.ARRAY, items: { type: Type.STRING } },
              confidence: { type: Type.NUMBER },
            },
            required: [
              "addressed_person",
              "items",
              "fulfilment",
              "location",
              "time",
              "notes",
              "missing",
              "confidence",
            ],
          },
        },
      });

      const validated = parseAndValidateCaptureServer(
        response.text ?? "{}",
        cleanTranscript
      );
      if (validated) {
        recordProviderSuccess("extract", "gemini", userKey);
      } else {
        recordProviderFailure("extract", "gemini", userKey);
      }
      persistAiUsageToDb();
      return validated;
    } catch {
      recordProviderFailure("extract", "gemini", userKey);
      persistAiUsageToDb();
      return null;
    }
  }

  app.post("/api/extract", async (req, res) => {
    const { transcript, uiLanguage = "en", userId } = req.body ?? {};
    const rawString = typeof transcript === "string" ? transcript : "";
    const cleanTranscript = rawString.trim();
    const words = cleanTranscript
      ? cleanTranscript.split(/\s+/).filter(Boolean)
      : [];

    // Input checks: skip if under 2 words or over 300 characters
    if (words.length < AI_GUARD_CONFIG.minWords) {
      return res.json({
        guarded: true,
        reason: "too_short",
        message: "Please speak or type your order again.",
      });
    }

    if (cleanTranscript.length > AI_GUARD_CONFIG.maxChars) {
      return res.json({
        fallback: true,
        reason: "too_long",
        message: "Please keep orders under 300 characters or edit the card below.",
      });
    }

    if (pauseAiCalls) {
      return res.json({
        fallback: true,
        reason: "paused",
      });
    }

    const cacheKey = getNormalizedCacheKey(cleanTranscript);
    const cached = readExtractionCache(cacheKey);
    if (cached) {
      ensureIstDayFresh();
      aiControlState.routes.extract.cacheHitsToday += 1;
      persistAiUsageToDb();
      return res.json({
        capture: cached.capture,
        textEn: cached.textEn,
        textTa: cached.textTa,
      });
    }

    const userKey =
      typeof userId === "string" && userId.trim()
        ? userId.trim()
        : req.ip || req.socket?.remoteAddress || "anonymous";

    const bucket = aiControlState.routes.extract;
    if (bucket.inFlightUsers.has(userKey)) {
      return res.json({
        fallback: true,
        reason: "in_flight",
        message: "Please wait a moment and try again",
      });
    }

    const nowMs = Date.now();
    if (isRouteRateLimited("extract", userKey, nowMs)) {
      return res.json({
        fallback: true,
        reason: "rate_limited",
        message: "Please wait a moment and try again",
      });
    }

    bucket.inFlightUsers.add(userKey);
    try {
      const nvidiaKey = process.env.NVIDIA_API_KEY?.trim() || "";
      if (nvidiaKey && isProviderAvailable("nvidia_nim", nowMs)) {
        const maxAttempts = 1 + AI_GUARD_CONFIG.jsonParseMaxRetries;
        for (let attempt = 0; attempt < maxAttempts; attempt++) {
          if (attempt > 0 && isRouteRateLimited("extract", userKey, Date.now())) {
            break;
          }
          const nimRes = await callNvidiaNimOnce(
            cleanTranscript,
            String(uiLanguage || "en"),
            nvidiaKey,
            userKey
          );

          // Never auto-retry on 429 or timeouts -> fall back at once
          if (nimRes.kind !== "ok" || !nimRes.content) {
            break;
          }

          const validated = parseAndValidateCaptureServer(
            nimRes.content,
            cleanTranscript
          );
          if (validated) {
            recordProviderSuccess("extract", "nvidia_nim", userKey);
            persistAiUsageToDb();
            writeExtractionCache(cacheKey, validated);
            return res.json({
              capture: validated.capture,
              textEn: validated.textEn,
              textTa: validated.textTa,
            });
          }

          recordProviderFailure("extract", "nvidia_nim", userKey);
          persistAiUsageToDb();
        }
      }

      const geminiResult = await extractWithGeminiFallback(
        cleanTranscript,
        String(uiLanguage || "en"),
        userKey
      );
      if (geminiResult) {
        writeExtractionCache(cacheKey, geminiResult);
        return res.json({
          capture: geminiResult.capture,
          textEn: geminiResult.textEn,
          textTa: geminiResult.textTa,
        });
      }

      return res.json({
        fallback: true,
        reason: "unavailable",
      });
    } finally {
      bucket.inFlightUsers.delete(userKey);
    }
  });

  app.post("/api/orders/translate", async (req, res) => {
    const { text, sourceLanguage = "ta", targetLanguage = "en" } = req.body ?? {};
    if (!text || typeof text !== "string" || !text.trim()) {
      return res.status(400).json({ error: "Text is required." });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: "Backup AI is unavailable.",
        code: "MISSING_API_KEY",
      });
    }

    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Translate this local shop order from ${sourceLanguage === "ta" ? "Tamil" : "English"} to ${targetLanguage === "ta" ? "Tamil" : "English"}. Keep names, numbers, and dates unchanged:\n\n${text.trim()}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              translatedText: { type: Type.STRING },
            },
            required: ["translatedText"],
          },
        },
      });
      const parsed = JSON.parse((response.text ?? "{}").trim());
      return res.json({ translatedText: parsed.translatedText || text });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Translation failed";
      console.error("Error in /api/orders/translate:", message);
      return res.status(502).json({ error: message, code: "GEMINI_UPSTREAM_ERROR" });
    }
  });

  return app;
}

export const app = createApiApp();

async function startStandaloneServer() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`ECHOX Kural Desk server running at http://0.0.0.0:${PORT}`);
  });
}

if (!process.env.VERCEL) {
  startStandaloneServer().catch((err) => {
    console.error("Failed to start server:", err);
    process.exit(1);
  });
}
