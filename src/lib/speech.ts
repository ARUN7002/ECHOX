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

function writeAsciiString(view: DataView, offset: number, str: string): void {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

function encodePcm16MonoWav(samples: Float32Array, sampleRate: number): Blob {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  writeAsciiString(view, 0, "RIFF");
  view.setUint32(4, 36 + numSamples * 2, true);
  writeAsciiString(view, 8, "WAVE");
  writeAsciiString(view, 12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // Byte rate
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
  writeAsciiString(view, 36, "data");
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(
      offset,
      clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff,
      true
    );
    offset += 2;
  }

  return new Blob([buffer], { type: "audio/wav" });
}

export async function convertBlobTo16kMonoWav(blob: Blob): Promise<Blob> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;

  if (!AudioCtx || typeof OfflineAudioContext === "undefined") {
    return blob;
  }

  const audioCtx = new AudioCtx();
  try {
    const arrayBuffer = await blob.arrayBuffer();
    const decoded = await audioCtx.decodeAudioData(arrayBuffer);
    const targetRate = 16000;
    const frameCount = Math.max(1, Math.ceil(decoded.duration * targetRate));
    const offlineCtx = new OfflineAudioContext(1, frameCount, targetRate);

    const source = offlineCtx.createBufferSource();
    source.buffer = decoded;
    source.connect(offlineCtx.destination);
    source.start(0);

    const rendered = await offlineCtx.startRendering();
    const channelData = rendered.getChannelData(0);
    return encodePcm16MonoWav(channelData, targetRate);
  } finally {
    await audioCtx.close().catch(() => undefined);
  }
}

export async function playVoiceNoteWithServer(params: {
  text: string;
  lang: Language;
  rateMode?: "normal" | "slow";
  speaker?: string;
  userId?: string;
}): Promise<SpeakResult> {
  const { text, lang, rateMode = "normal", speaker, userId } = params;
  const targetLanguageCode = lang === "ta" ? "ta-IN" : "en-IN";

  try {
    const res = await fetch("/api/speak", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text,
        targetLanguageCode,
        speaker,
        rateMode,
        userId,
      }),
    });

    if (res.ok) {
      const data = (await res.json()) as {
        audioBase64?: string;
        mimeType?: string;
        fallback?: boolean;
      };
      if (!data.fallback && data.audioBase64) {
        const binary = atob(data.audioBase64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        const blob = new Blob([bytes], {
          type: data.mimeType || "audio/wav",
        });
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audio.onended = () => URL.revokeObjectURL(url);
        audio.onerror = () => URL.revokeObjectURL(url);
        await audio.play();
        return {
          spoken: true,
          missingTamilVoice: false,
          unsupported: false,
        };
      }
    }
  } catch {
    // Fall through cleanly to browser speechSynthesis
  }

  return speakVoiceNote(text, lang, rateMode);
}

export interface ServerTranscribeOutcome {
  transcript: string;
  engine: "sarvam" | "gemini" | null;
  usedBackup: boolean;
  rateLimited?: boolean;
}

export async function transcribeAudioWithServer(
  blob: Blob,
  speakLanguage: Language,
  userId?: string
): Promise<ServerTranscribeOutcome> {
  try {
    const wavBlob = await convertBlobTo16kMonoWav(blob);
    const audioBase64 = await blobToBase64(wavBlob);
    const languageCode = speakLanguage === "ta" ? "ta-IN" : "en-IN";

    const response = await fetch("/api/transcribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        audioBase64,
        mimeType: wavBlob.type || "audio/wav",
        languageCode,
        userId,
      }),
    });

    if (!response.ok) {
      return { transcript: "", engine: null, usedBackup: false };
    }

    const data = (await response.json()) as {
      transcript?: string;
      engine?: "sarvam" | "gemini" | null;
      usedBackup?: boolean;
      rateLimited?: boolean;
    };
    return {
      transcript: (data.transcript || "").trim(),
      engine: data.engine ?? null,
      usedBackup: Boolean(data.usedBackup),
      rateLimited: Boolean(data.rateLimited),
    };
  } catch {
    return { transcript: "", engine: null, usedBackup: false };
  }
}
