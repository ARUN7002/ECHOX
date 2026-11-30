import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = "gemini-4-hydrogen";
const DB_DIR = path.resolve(__dirname, "data");
const DB_FILE = path.join(DB_DIR, "echox-db.json");

const QWEN_SYSTEM_PROMPT = `You extract order keywords from a spoken transcript. The transcript may be Tamil script, romanized Tamil (Tanglish), English, or a mix, and may contain greetings and small talk. Ignore small talk. Extract only what is explicitly said. Never invent a name, item, place or time. Normalize item names to English (venum = want, ku = at/for, v2la = at home). Convert times to 24h HH:MM. If an essential field is missing (items, fulfilment, and for delivery: location, and time), list it in 'missing'. Return JSON only.

Few-shot examples:
1) Transcript: "Vanakkam anna, veetla ellarum nalla irukangala? Enaku 2 kg ponni arisi v2la 6 pm ku venum, Anna Nagar 3rd street"
Output: {"addressed_person":null,"items":[{"name":"ponni rice","qty":2,"unit":"kg"}],"fulfilment":"delivery","location":"Anna Nagar 3rd street","time":"18:00","notes":null,"missing":[],"confidence":0.95}

2) Transcript: "வணக்கம், இரண்டு காட்டன் பிளவுஸ் தைக்க வேண்டும், கடைக்கு வந்து வாங்கிக்கிறேன்"
Output: {"addressed_person":null,"items":[{"name":"cotton blouse stitching","qty":2,"unit":"pieces"}],"fulfilment":"pickup","location":null,"time":null,"notes":null,"missing":["time"],"confidence":0.92}

3) Transcript: "Ravi order ready, 4 pm kudukalam, button fix paniyachu"
Output: {"addressed_person":"Ravi","items":[{"name":"button fix","qty":null,"unit":null}],"fulfilment":"pickup","location":null,"time":"16:00","notes":"order ready","missing":[],"confidence":0.93}

4) Transcript: "Hey buddy, hope business is good. Need mixer jar coupler repaired and delivered by 5:30 PM"
Output: {"addressed_person":null,"items":[{"name":"mixer jar coupler repair","qty":1,"unit":"piece"}],"fulfilment":"delivery","location":null,"time":"17:30","notes":null,"missing":["location"],"confidence":0.9}`;

const QWEN_JSON_SCHEMA = {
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
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function writeDbFile(payload: Record<string, unknown>): void {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), "utf8");
  fs.renameSync(tmpFile, DB_FILE);
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: "12mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, hasGeminiKey: Boolean(getGeminiClient()) });
  });

  app.post("/api/orders/transcribe", async (req, res) => {
    const {
      audioBase64,
      mimeType = "audio/webm",
      languageHint = "ta",
    } = req.body ?? {};

    if (!audioBase64 || typeof audioBase64 !== "string") {
      return res.status(400).json({ error: "Audio payload is required." });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: "Audio transcription is unavailable.",
        code: "MISSING_API_KEY",
      });
    }

    try {
      const cleanedBase64 = audioBase64.includes(",")
        ? audioBase64.split(",")[1]
        : audioBase64;
      const cleanMime = String(mimeType).split(";")[0].trim() || "audio/webm";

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
                languageHint === "ta"
                  ? "Tamil, Tanglish (romanized Tamil), or English"
                  : "English, Tamil, or Tanglish"
              }. Return only the spoken words.`,
            },
          ],
        },
      });

      const transcript = (response.text ?? "").trim();
      return res.json({ transcript });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Audio transcription failed";
      console.error("Error in /api/orders/transcribe:", message);
      return res.status(502).json({
        error: message,
        code: "GEMINI_TRANSCRIBE_ERROR",
      });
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
      writeDbFile({
        shops: body.shops,
        users: body.users ?? [],
        orders: body.orders ?? [],
        ledger: body.ledger ?? [],
        notifications: body.notifications ?? [],
        updatedAt: new Date().toISOString(),
      });
      return res.json({ ok: true });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Database write error";
      return res.status(500).json({ error: message });
    }
  });

  // Keyword Capture endpoint: tries server-reachable Ollama first, then falls back to Gemini API
  app.post("/api/orders/parse", async (req, res) => {
    const {
      transcript,
      ollamaUrl = "http://localhost:11434",
      ollamaModel = "qwen3:8b",
      shopType = "tailor",
      shopName = "Kaveri Tailors",
    } = req.body ?? {};

    if (!transcript || typeof transcript !== "string" || !transcript.trim()) {
      return res.status(400).json({ error: "Transcript is required." });
    }

    // 1. Try Ollama on server if configured/reachable
    try {
      const cleanBase = String(ollamaUrl).replace(/\/+$/, "");
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      const ollamaRes = await fetch(`${cleanBase}/api/chat`, {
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
            { role: "user", content: transcript.trim() },
          ],
        }),
      });
      clearTimeout(timer);

      if (ollamaRes.ok) {
        const data = (await ollamaRes.json()) as {
          message?: { content?: string };
        };
        const contentStr = data?.message?.content ?? "{}";
        const capture = JSON.parse(contentStr);
        return res.json({ capture, usedBackup: false });
      }
    } catch {
      // Ollama offline on server — fall back to Gemini API
    }

    // 2. Gemini API Backup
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
        contents: `Shop: ${shopName} (${shopType})\nTranscript: ${transcript.trim()}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction: `${QWEN_SYSTEM_PROMPT}\nAlso return clean bilingual summaries textEn (English) and textTa (Tamil) summarizing ONLY the extracted keywords (never small talk).`,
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
              textEn: { type: Type.STRING },
              textTa: { type: Type.STRING },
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
              "textEn",
              "textTa",
            ],
          },
        },
      });

      const raw = (response.text ?? "{}").trim();
      const parsed = JSON.parse(raw);
      return res.json({
        capture: {
          addressed_person: parsed.addressed_person ?? null,
          items: Array.isArray(parsed.items) ? parsed.items : [],
          fulfilment:
            parsed.fulfilment === "delivery" || parsed.fulfilment === "pickup"
              ? parsed.fulfilment
              : null,
          location: parsed.location ?? null,
          time: parsed.time ?? null,
          notes: parsed.notes ?? null,
          missing: Array.isArray(parsed.missing) ? parsed.missing : [],
          confidence:
            typeof parsed.confidence === "number" ? parsed.confidence : 0.85,
        },
        textEn: parsed.textEn || "",
        textTa: parsed.textTa || "",
        usedBackup: true,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gemini parse failed";
      console.error("Error in /api/orders/parse:", message);
      return res.status(502).json({
        error: message,
        code: "GEMINI_UPSTREAM_ERROR",
      });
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

createApp().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
