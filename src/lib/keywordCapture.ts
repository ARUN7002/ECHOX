import { AI_GUARD_CONFIG } from "../../aiGuardConfig";
import type { KeywordCaptureResult, KeywordItem, Language } from "../types";

// Cross-script lexicon so Tamil/Tanglish transcripts match normalized English item names
const ITEM_SYNONYM_GROUPS: string[][] = [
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

function itemMatchesTranscript(itemName: string, transcript: string): boolean {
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
    for (const group of ITEM_SYNONYM_GROUPS) {
      if (group.includes(tok)) {
        if (group.some((syn) => normTranscript.includes(syn))) {
          return true;
        }
      }
    }
  }
  return false;
}

const SHOP_TYPE_ITEM_CATALOG: Record<string, string[]> = {
  tailor: [
    "cotton blouse stitching",
    "saree blouse piping",
    "school uniform skirt hemming",
    "saree fall & pico",
    "pant waist alteration",
    "shirt sleeve hemming",
    "silk kurta collar repair",
    "button fix",
    "zipper replacement",
  ],
  grocery: [
    "ponni rice",
    "gingelly oil",
    "toor dal",
    "filter coffee powder",
    "jaggery",
    "milk",
    "sugar",
    "eggs",
    "tomatoes",
    "onions",
    "potatoes",
  ],
  repair: [
    "mixer jar coupler repair",
    "ceiling fan capacitor",
    "iron box cord repair",
    "bicycle puncture repair",
    "shoe sole stitching",
    "key duplication",
    "phone screen replacement",
  ],
  other: [],
};

const TANGLISH_TO_ENGLISH_WORDS: Record<string, string> = {
  arisi: "rice",
  "அரிசி": "rice",
  "பொன்னி": "ponni",
  blouse: "blouse",
  "பிளவுஸ்": "blouse",
  sattai: "shirt",
  "சட்டை": "shirt",
  pavadai: "skirt",
  "பாவாடை": "skirt",
  seerudai: "uniform",
  "சீருடை": "uniform",
  podavai: "saree",
  "சேலை": "saree",
  ennai: "oil",
  "எண்ணெய்": "oil",
  paruppu: "dal",
  "பருப்பு": "dal",
  vellam: "jaggery",
  "வெல்லம்": "jaggery",
  paal: "milk",
  "பால்": "milk",
  sakkara: "sugar",
  "சர்க்கரை": "sugar",
  muttai: "eggs",
  "முட்டை": "eggs",
  thaikkanum: "stitching",
  thaiyal: "stitching",
  "தைக்க": "stitching",
  oram: "hemming",
  "ஓரம்": "hemming",
  pazhuthu: "repair",
  "பழுது": "repair",
  mixie: "mixer",
  "மிக்ஸி": "mixer",
  "ஜார்": "jar",
  "கப்ளர்": "coupler",
  thakkali: "tomatoes",
  "தக்காளி": "tomatoes",
  vengayam: "onions",
  "வெங்காயம்": "onions",
  "காட்டன்": "cotton",
  pattu: "silk",
  "பட்டு": "silk",
};

function normalizeTanglishWords(rawName: string): string {
  const words = rawName
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => TANGLISH_TO_ENGLISH_WORDS[w] ?? w);
  return words.join(" ").trim() || rawName.trim();
}

function fuzzyMatchShopItem(
  itemName: string,
  shopType?: string,
  shopItemHistory: string[] = []
): string {
  const normalized = normalizeTanglishWords(itemName);
  const catalog = [
    ...shopItemHistory,
    ...(shopType ? SHOP_TYPE_ITEM_CATALOG[shopType] ?? [] : []),
  ];
  if (catalog.length === 0) return normalized;

  const queryTokens = normalized
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2);
  if (queryTokens.length === 0) return normalized;

  let bestMatch = normalized;
  let bestScore = 0;

  for (const candidate of catalog) {
    const candTokens = candidate
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 2);
    if (candTokens.length === 0) continue;

    let overlap = 0;
    for (const qt of queryTokens) {
      if (
        candTokens.some(
          (ct) => ct === qt || ct.startsWith(qt) || qt.startsWith(ct)
        )
      ) {
        overlap += 1;
      }
    }
    const unionSize = new Set([...queryTokens, ...candTokens]).size;
    const score = unionSize > 0 ? overlap / unionSize : 0;
    if (overlap >= 2 && score >= 0.5 && score > bestScore) {
      bestScore = score;
      bestMatch = candidate;
    }
  }

  return bestMatch;
}

export function validateAndResolveTime(
  modelTime: string | null,
  transcript: string,
  now: Date = new Date()
): string | null {
  const hhmmRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;
  if (modelTime && hhmmRegex.test(modelTime.trim())) {
    return modelTime.trim();
  }

  // Try parsing explicit 12h/24h time directly from transcript (e.g. "4 pm", "5:30 PM", "18:00", "6 மணி")
  const explicitMatch = transcript.match(
    /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm|மணி)?\b/i
  );
  if (explicitMatch) {
    let hr = Number(explicitMatch[1]);
    const min = explicitMatch[2] ? Number(explicitMatch[2]) : 0;
    const meridiem = (explicitMatch[3] || "").toLowerCase();
    if (min >= 0 && min < 60 && hr >= 0 && hr <= 23) {
      if (meridiem === "pm" && hr < 12) hr += 12;
      if (meridiem === "am" && hr === 12) hr = 0;
      if (meridiem === "மணி" && hr >= 1 && hr <= 11) {
        const lower = transcript.toLowerCase();
        if (
          lower.includes("மாலை") ||
          lower.includes("இரவு") ||
          lower.includes("evening") ||
          lower.includes("night")
        ) {
          if (hr < 12) hr += 12;
        }
      }
      if (meridiem || hr >= 13) {
        return `${String(hr).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
      }
    }
  }

  // Resolve relative time phrases using device clock
  const lower = transcript.toLowerCase();
  const currentHour = now.getHours();

  if (
    lower.includes("evening") ||
    lower.includes("sayangalam") ||
    lower.includes("மாலை")
  ) {
    const targetHour = currentHour >= 18 ? Math.min(21, currentHour + 1) : 18;
    return `${String(targetHour).padStart(2, "0")}:00`;
  }
  if (
    lower.includes("night") ||
    lower.includes("iravu") ||
    lower.includes("இரவு")
  ) {
    return "20:00";
  }
  if (
    lower.includes("afternoon") ||
    lower.includes("madhyanam") ||
    lower.includes("மதியம்")
  ) {
    return "14:00";
  }
  if (
    lower.includes("morning") ||
    lower.includes("kaalai") ||
    lower.includes("காலை")
  ) {
    return "09:30";
  }
  if (
    lower.includes("tomorrow") ||
    lower.includes("naalai") ||
    lower.includes("நாளை")
  ) {
    return "10:00";
  }

  return null;
}

/**
 * Deterministic code-side checks (never trust the LLM blindly):
 * 1. Reject any item whose name does not appear in the transcript in some form.
 * 2. Validate time as strict 24h HH:MM and resolve relative phrases using device clock.
 * 3. Recompute 'missing' deterministically.
 */
export function applyCodeSideChecks(
  raw: Partial<KeywordCaptureResult>,
  transcript: string,
  now: Date = new Date(),
  shopType?: string,
  shopItemHistory: string[] = []
): KeywordCaptureResult {
  const rawItems: KeywordItem[] = Array.isArray(raw.items) ? raw.items : [];
  const verifiedItems = rawItems
    .filter(
      (it) =>
        it &&
        typeof it.name === "string" &&
        it.name.trim().length > 0 &&
        itemMatchesTranscript(it.name.trim(), transcript)
    )
    .map((it) => ({
      name: fuzzyMatchShopItem(it.name.trim(), shopType, shopItemHistory),
      qty: typeof it.qty === "number" && Number.isFinite(it.qty) ? it.qty : null,
      unit: typeof it.unit === "string" && it.unit.trim() ? it.unit.trim() : null,
    }));

  const lower = transcript.toLowerCase();
  let fulfilment: "delivery" | "pickup" | null =
    raw.fulfilment === "delivery" || raw.fulfilment === "pickup"
      ? raw.fulfilment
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
      lower.includes("shop") ||
      lower.includes("kadai") ||
      lower.includes("கடைக்கு") ||
      lower.includes("வந்து")
    ) {
      fulfilment = "pickup";
    }
  }

  const location =
    typeof raw.location === "string" && raw.location.trim().length > 0
      ? raw.location.trim()
      : null;

  const validatedTime = validateAndResolveTime(
    typeof raw.time === "string" ? raw.time : null,
    transcript,
    now
  );

  const missingSet = new Set<string>();
  if (verifiedItems.length === 0) missingSet.add("items");
  if (!fulfilment) missingSet.add("fulfilment");
  if (fulfilment === "delivery" && !location) missingSet.add("location");
  if (!validatedTime) missingSet.add("time");

  const confidence =
    typeof raw.confidence === "number" && Number.isFinite(raw.confidence)
      ? Math.max(0, Math.min(1, raw.confidence))
      : 0.75;

  return {
    addressed_person:
      typeof raw.addressed_person === "string" && raw.addressed_person.trim()
        ? raw.addressed_person.trim()
        : null,
    items: verifiedItems,
    fulfilment,
    location,
    time: validatedTime,
    notes:
      typeof raw.notes === "string" && raw.notes.trim()
        ? raw.notes.trim()
        : null,
    missing: Array.from(missingSet),
    confidence,
  };
}

export function getFollowUpQuestionForMissing(
  missing: string[],
  lang: Language
): string | null {
  if (!missing.length) return null;
  const first = missing[0];
  if (first === "items") {
    return lang === "ta"
      ? "எந்தப் பொருள் அல்லது வேலை வேண்டும்?"
      : "What item or service do you need?";
  }
  if (first === "location") {
    return lang === "ta"
      ? "எங்கே டெலிவரி செய்ய வேண்டும்?"
      : "Where should we deliver?";
  }
  if (first === "fulfilment") {
    return lang === "ta"
      ? "கடையில் வந்து வாங்குவீர்களா அல்லது டெலிவரியா?"
      : "Is this for pickup or delivery?";
  }
  if (first === "time") {
    return lang === "ta"
      ? "எத்தனை மணிக்கு வேண்டும்?"
      : "What time do you need it?";
  }
  return null;
}

export interface CapturePipelineOutcome {
  capture: KeywordCaptureResult;
  textEn: string;
  textTa: string;
  usedBackup: boolean;
  offlineFallback: boolean;
  tooShort?: boolean;
  guardReason?: "too_short" | "too_long" | "rate_limited" | "in_flight" | "paused" | "unavailable";
  guardMessage?: string;
}

export function buildSummariesFromCapture(
  capture: KeywordCaptureResult,
  rawTranscript: string
): { textEn: string; textTa: string } {
  if (capture.items.length === 0) {
    return { textEn: rawTranscript, textTa: rawTranscript };
  }
  const itemsEn = capture.items
    .map((it) =>
      [it.qty !== null ? it.qty : null, it.unit, it.name]
        .filter(Boolean)
        .join(" ")
    )
    .join(", ");
  const partsEn = [
    capture.addressed_person ? `${capture.addressed_person}:` : null,
    itemsEn,
    capture.fulfilment === "delivery"
      ? `delivery${capture.location ? ` to ${capture.location}` : ""}`
      : capture.fulfilment === "pickup"
      ? "pickup"
      : null,
    capture.time ? `at ${capture.time}` : null,
  ].filter(Boolean);

  const partsTa = [
    capture.addressed_person ? `${capture.addressed_person}:` : null,
    itemsEn,
    capture.fulfilment === "delivery"
      ? `டெலிவரி${capture.location ? ` (${capture.location})` : ""}`
      : capture.fulfilment === "pickup"
      ? "கடையில் பெறுதல்"
      : null,
    capture.time ? `${capture.time} மணிக்கு` : null,
  ].filter(Boolean);

  return {
    textEn: partsEn.join(" · "),
    textTa: partsTa.join(" · "),
  };
}

function buildTypedFallbackOutcome(
  transcript: string,
  guardReason?: CapturePipelineOutcome["guardReason"],
  guardMessage?: string,
  shopType?: string,
  shopItemHistory: string[] = []
): CapturePipelineOutcome {
  const trimmed = transcript.trim();
  const checked = applyCodeSideChecks(
    {
      addressed_person: null,
      items: trimmed ? [{ name: trimmed.slice(0, 48), qty: 1, unit: null }] : [],
      fulfilment: null,
      location: null,
      time: null,
      notes: null,
      missing: [],
      confidence: 0.4,
    },
    trimmed,
    new Date(),
    shopType,
    shopItemHistory
  );
  if (checked.items.length === 0 && trimmed) {
    checked.items = [{ name: trimmed.slice(0, 48), qty: null, unit: null }];
    checked.missing = checked.missing.filter((m) => m !== "items");
  }
  const summaries = buildSummariesFromCapture(checked, trimmed);
  return {
    capture: checked,
    textEn: summaries.textEn,
    textTa: summaries.textTa,
    usedBackup: true,
    offlineFallback: true,
    guardReason,
    guardMessage,
  };
}

/**
 * Pipeline (explicit user action only):
 * 1. Enforce min-word (2) and max-char (300) guards before touching the server.
 * 2. Call POST /api/extract with { transcript, uiLanguage, userId }.
 * 3. On rate-limit, pause, or failure, open the editable typed confirm-card form so the order never blocks.
 */
export async function runKeywordCapturePipeline(params: {
  transcript: string;
  spokenLanguage: Language;
  uiLanguage: Language;
  shopType: string;
  shopName: string;
  shopItemHistory?: string[];
  userId?: string;
}): Promise<CapturePipelineOutcome> {
  const { transcript, uiLanguage, shopType, shopItemHistory, userId } = params;
  const trimmed = transcript.trim();
  const words = trimmed ? trimmed.split(/\s+/).filter(Boolean) : [];

  if (words.length < AI_GUARD_CONFIG.minWords) {
    return {
      capture: {
        addressed_person: null,
        items: [],
        fulfilment: null,
        location: null,
        time: null,
        notes: null,
        missing: ["items"],
        confidence: 0,
      },
      textEn: "",
      textTa: "",
      usedBackup: false,
      offlineFallback: false,
      tooShort: true,
      guardReason: "too_short",
    };
  }

  if (trimmed.length > AI_GUARD_CONFIG.maxChars) {
    return buildTypedFallbackOutcome(
      trimmed,
      "too_long",
      undefined,
      shopType,
      shopItemHistory
    );
  }

  try {
    const res = await fetch("/api/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        transcript: trimmed,
        uiLanguage,
        userId,
      }),
    });

    if (res.ok) {
      const data = await res.json();
      if (data.guarded && data.reason === "too_short") {
        return {
          capture: {
            addressed_person: null,
            items: [],
            fulfilment: null,
            location: null,
            time: null,
            notes: null,
            missing: ["items"],
            confidence: 0,
          },
          textEn: "",
          textTa: "",
          usedBackup: false,
          offlineFallback: false,
          tooShort: true,
          guardReason: "too_short",
          guardMessage: data.message,
        };
      }

      if (data.fallback) {
        return buildTypedFallbackOutcome(
          trimmed,
          data.reason || "unavailable",
          data.message,
          shopType,
          shopItemHistory
        );
      }

      if (data.capture) {
        const checked = applyCodeSideChecks(
          data.capture,
          trimmed,
          new Date(),
          shopType,
          shopItemHistory
        );
        const fallbackSummaries = buildSummariesFromCapture(checked, trimmed);
        return {
          capture: checked,
          textEn: data.textEn || fallbackSummaries.textEn,
          textTa: data.textTa || fallbackSummaries.textTa,
          usedBackup: false,
          offlineFallback: false,
        };
      }
    }
  } catch {
    // Server unreachable — fall through to editable confirm-card form
  }

  return buildTypedFallbackOutcome(
    trimmed,
    "unavailable",
    undefined,
    shopType,
    shopItemHistory
  );
}
