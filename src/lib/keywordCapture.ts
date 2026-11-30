import type { KeywordCaptureResult, KeywordItem, Language } from "../types";

export const QWEN_SYSTEM_PROMPT = `You extract order keywords from a spoken transcript. The transcript may be Tamil script, romanized Tamil (Tanglish), English, or a mix, and may contain greetings and small talk. Ignore small talk. Extract only what is explicitly said. Never invent a name, item, place or time. Normalize item names to English (venum = want, ku = at/for, v2la = at home). Convert times to 24h HH:MM. If an essential field is missing (items, fulfilment, and for delivery: location, and time), list it in 'missing'. Return JSON only.

Few-shot examples:
1) Transcript: "Vanakkam anna, veetla ellarum nalla irukangala? Enaku 2 kg ponni arisi v2la 6 pm ku venum, Anna Nagar 3rd street"
Output: {"addressed_person":null,"items":[{"name":"ponni rice","qty":2,"unit":"kg"}],"fulfilment":"delivery","location":"Anna Nagar 3rd street","time":"18:00","notes":null,"missing":[],"confidence":0.95}

2) Transcript: "வணக்கம், இரண்டு காட்டன் பிளவுஸ் தைக்க வேண்டும், கடைக்கு வந்து வாங்கிக்கிறேன்"
Output: {"addressed_person":null,"items":[{"name":"cotton blouse stitching","qty":2,"unit":"pieces"}],"fulfilment":"pickup","location":null,"time":null,"notes":null,"missing":["time"],"confidence":0.92}

3) Transcript: "Ravi order ready, 4 pm kudukalam, button fix paniyachu"
Output: {"addressed_person":"Ravi","items":[{"name":"button fix","qty":null,"unit":null}],"fulfilment":"pickup","location":null,"time":"16:00","notes":"order ready","missing":[],"confidence":0.93}

4) Transcript: "Hey buddy, hope business is good. Need mixer jar coupler repaired and delivered by 5:30 PM"
Output: {"addressed_person":null,"items":[{"name":"mixer jar coupler repair","qty":1,"unit":"piece"}],"fulfilment":"delivery","location":null,"time":"17:30","notes":null,"missing":["location"],"confidence":0.9}`;

export const QWEN_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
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
  properties: {
    addressed_person: { type: ["string", "null"] },
    items: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "qty", "unit"],
        properties: {
          name: { type: "string" },
          qty: { type: ["number", "null"] },
          unit: { type: ["string", "null"] },
        },
      },
    },
    fulfilment: { type: ["string", "null"], enum: ["delivery", "pickup", null] },
    location: { type: ["string", "null"] },
    time: { type: ["string", "null"] },
    notes: { type: ["string", "null"] },
    missing: { type: "array", items: { type: "string" } },
    confidence: { type: "number" },
  },
};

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
  now: Date = new Date()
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
      name: it.name.trim(),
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

/**
 * Pipeline:
 * 1. Try local Qwen via Ollama (POST <ollamaUrl>/api/chat) directly from browser.
 * 2. If unreachable, call /api/orders/parse (which tries server Ollama -> Gemini API backup).
 * 3. If both fail, build local editable fallback so order is NEVER blocked.
 */
export async function runKeywordCapturePipeline(params: {
  transcript: string;
  ollamaUrl: string;
  ollamaModel: string;
  spokenLanguage: Language;
  uiLanguage: Language;
  shopType: string;
  shopName: string;
}): Promise<CapturePipelineOutcome> {
  const {
    transcript,
    ollamaUrl,
    ollamaModel,
    spokenLanguage,
    uiLanguage,
    shopType,
    shopName,
  } = params;

  const cleanBase = ollamaUrl.replace(/\/+$/, "");

  // Step 1: Try Local Ollama Qwen directly
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3200);
    const res = await fetch(`${cleanBase}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        model: ollamaModel || "qwen3:8b",
        stream: false,
        think: false,
        options: { temperature: 0 },
        format: QWEN_JSON_SCHEMA,
        messages: [
          { role: "system", content: QWEN_SYSTEM_PROMPT },
          { role: "user", content: transcript },
        ],
      }),
    });
    clearTimeout(timer);

    if (res.ok) {
      const data = await res.json();
      const contentStr = data?.message?.content ?? data?.response ?? "{}";
      const parsed = JSON.parse(contentStr) as Partial<KeywordCaptureResult>;
      const checked = applyCodeSideChecks(parsed, transcript);
      const summaries = buildSummariesFromCapture(checked, transcript);
      return {
        capture: checked,
        textEn: summaries.textEn,
        textTa: summaries.textTa,
        usedBackup: false,
        offlineFallback: false,
      };
    }
  } catch {
    // Local Ollama unreachable — fall back cleanly
  }

  // Step 2: Server fallback (tries server-side Ollama if reachable, else Gemini API)
  try {
    const res = await fetch("/api/orders/parse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        transcript,
        ollamaUrl: cleanBase,
        ollamaModel: ollamaModel || "qwen3:8b",
        spokenLanguage,
        uiLanguage,
        shopType,
        shopName,
      }),
    });

    if (res.ok) {
      const data = await res.json();
      const checked = applyCodeSideChecks(data.capture, transcript);
      const fallbackSummaries = buildSummariesFromCapture(checked, transcript);
      return {
        capture: checked,
        textEn: data.textEn || fallbackSummaries.textEn,
        textTa: data.textTa || fallbackSummaries.textTa,
        usedBackup: Boolean(data.usedBackup),
        offlineFallback: false,
      };
    }
  } catch {
    // Gemini unreachable too — fall through to editable manual form
  }

  // Step 3: Never block the order — offline manual editable fallback
  const checked = applyCodeSideChecks(
    {
      addressed_person: null,
      items: [{ name: transcript.trim().slice(0, 48), qty: 1, unit: null }],
      fulfilment: null,
      location: null,
      time: null,
      notes: null,
      missing: [],
      confidence: 0.4,
    },
    transcript
  );
  const summaries = buildSummariesFromCapture(checked, transcript);
  return {
    capture: checked,
    textEn: summaries.textEn,
    textTa: summaries.textTa,
    usedBackup: true,
    offlineFallback: true,
  };
}
