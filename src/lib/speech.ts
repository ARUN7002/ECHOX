import type { Language } from "../types";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal: boolean;
  length: number;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

export interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

export function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window === "undefined" ? false : "speechSynthesis" in window;
}

export function findVoiceForLanguage(lang: Language): {
  voice: SpeechSynthesisVoice | null;
  allVoicesCount: number;
  tamilVoices: SpeechSynthesisVoice[];
  englishIndiaVoices: SpeechSynthesisVoice[];
} {
  if (!isSpeechSynthesisSupported()) {
    return {
      voice: null,
      allVoicesCount: 0,
      tamilVoices: [],
      englishIndiaVoices: [],
    };
  }
  const voices = window.speechSynthesis.getVoices();
  const tamilVoices = voices.filter((v) =>
    v.lang.toLowerCase().startsWith("ta")
  );
  const englishIndiaVoices = voices.filter(
    (v) =>
      v.lang.toLowerCase() === "en-in" ||
      v.lang.toLowerCase().startsWith("en-")
  );

  if (lang === "ta") {
    const exact = voices.find((v) => v.lang.toLowerCase() === "ta-in");
    return {
      voice: exact || tamilVoices[0] || null,
      allVoicesCount: voices.length,
      tamilVoices,
      englishIndiaVoices,
    };
  }

  const exactEnIn = voices.find((v) => v.lang.toLowerCase() === "en-in");
  const fallbackEn = voices.find((v) => v.lang.toLowerCase().startsWith("en"));
  return {
    voice: exactEnIn || fallbackEn || null,
    allVoicesCount: voices.length,
    tamilVoices,
    englishIndiaVoices,
  };
}

export interface SpeakResult {
  spoken: boolean;
  missingTamilVoice: boolean;
  unsupported: boolean;
  voiceUsedName?: string;
}

export function speakVoiceNote(
  text: string,
  lang: Language,
  rateMode: "normal" | "slow" = "normal"
): SpeakResult {
  if (!isSpeechSynthesisSupported()) {
    return { spoken: false, missingTamilVoice: lang === "ta", unsupported: true };
  }

  try {
    window.speechSynthesis.cancel();
    const { voice, tamilVoices } = findVoiceForLanguage(lang);
    const missingTamilVoice = lang === "ta" && tamilVoices.length === 0;

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang === "ta" ? "ta-IN" : "en-IN";
    utterance.rate = rateMode === "slow" ? 0.82 : 0.96;
    if (voice) {
      utterance.voice = voice;
    }

    window.speechSynthesis.speak(utterance);

    return {
      spoken: !missingTamilVoice,
      missingTamilVoice,
      unsupported: false,
      voiceUsedName: voice?.name,
    };
  } catch {
    return { spoken: false, missingTamilVoice: lang === "ta", unsupported: true };
  }
}

export function getPreferredAudioMimeType(): string {
  if (typeof window === "undefined" || typeof MediaRecorder === "undefined") {
    return "audio/webm";
  }
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported?.(mime)) {
      return mime;
    }
  }
  return "";
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Could not encode audio"));
      }
    };
    reader.onerror = () => reject(new Error("Audio read failed"));
    reader.readAsDataURL(blob);
  });
}

export async function transcribeAudioWithServer(
  blob: Blob,
  languageHint: Language
): Promise<string> {
  const audioBase64 = await blobToBase64(blob);
  const response = await fetch("/api/orders/transcribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      audioBase64,
      mimeType: blob.type || "audio/webm",
      languageHint,
    }),
  });
  if (!response.ok) {
    throw new Error("Transcription failed");
  }
  const data = (await response.json()) as { transcript?: string };
  return (data.transcript || "").trim();
}
