export const AI_GUARD_CONFIG = {
  // Endpoints & model/speaker defaults
  nvidiaNimUrl: "https://integrate.api.nvidia.com/v1/chat/completions",
  defaultNimModel: "meta/llama-3.3-70b-instruct",
  sarvamSttUrl: "https://api.sarvam.ai/speech-to-text",
  sarvamSttModel: "saaras:v3",
  sarvamTtsUrl: "https://api.sarvam.ai/text-to-speech",
  sarvamTtsModel: "bulbul:v4-flash",
  defaultSarvamSpeaker: "shubh_enhi_ads",

  // Input validation guards
  minWords: 2,
  maxChars: 300,
  maxRecordingSeconds: 25,
  speakMaxChars: 500,

  // Per-user rate limits (fall back to IP)
  transcribePerUserPerMinute: 6,
  transcribePerUserPerDay: 60,
  extractPerUserPerMinute: 6,
  extractPerUserPerDay: 60,
  speakPerUserPerMinute: 10,
  speakPerUserPerDay: 100,

  // Global daily caps (reset midnight IST)
  transcribeGlobalPerDay: 300,
  extractGlobalPerDay: 300,
  speakGlobalPerDay: 500,

  // Client tap debounce
  tapDebounceMs: 1000,

  // Caching
  cacheTtlMs: 10 * 60 * 1000, // 10 minutes for extract
  speakCacheTtlMs: 30 * 60 * 1000, // 30 minutes for speak voice notes
  cacheMaxEntries: 500,

  // Cost & timeout control
  maxTokens: 300,
  temperature: 0,
  timeoutMs: 10 * 1000,

  // Retries (JSON parse failure only)
  jsonParseMaxRetries: 1,

  // Circuit breaker (per provider)
  circuitBreakerFailureThreshold: 3,
  circuitBreakerCooldownMs: 2 * 60 * 1000,

  // Daily midnight reset timezone
  resetTimeZone: "Asia/Kolkata",
} as const;
