// API provider configuration — stored in localStorage, read by API routes via request headers
// All values are client-side only (never sent to server except as request headers)

export type TranslationProvider = "mymemory" | "custom";
export type AIProvider = "custom";
export type DictProvider = "freedict" | "custom";
export type TTSProvider = "google" | "webspeech" | "openai";

export interface APIConfig {
  // Translation
  translationProvider: TranslationProvider;
  translationCustomBaseUrl: string;
  translationCustomKey: string;
  translationCustomModel: string;

  // AI (QA + grammar)
  aiProvider: AIProvider;
  aiCustomBaseUrl: string;
  aiCustomKey: string;
  aiCustomModel: string;

  // Dictionary / word lookup
  dictProvider: DictProvider;
  dictCustomBaseUrl: string;
  dictCustomKey: string;
  dictCustomModel: string;

  // TTS
  ttsProvider: TTSProvider;
  ttsOpenAIKey: string;
  ttsOpenAIVoice: string;
}

const STORAGE_KEY = "lingua_api_config";

const DEFAULTS: APIConfig = {
  translationProvider: "mymemory",
  translationCustomBaseUrl: "",
  translationCustomKey: "",
  translationCustomModel: "gpt-4o-mini",

  aiProvider: "custom",
  aiCustomBaseUrl: "",
  aiCustomKey: "",
  aiCustomModel: "gpt-4o-mini",

  dictProvider: "freedict",
  dictCustomBaseUrl: "",
  dictCustomKey: "",
  dictCustomModel: "gpt-4o-mini",

  ttsProvider: "google",
  ttsOpenAIKey: "",
  ttsOpenAIVoice: "alloy",
};

export function loadAPIConfig(): APIConfig {
  if (typeof window === "undefined") return DEFAULTS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULTS;
    return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    return DEFAULTS;
  }
}

export function saveAPIConfig(config: Partial<APIConfig>) {
  if (typeof window === "undefined") return;
  const current = loadAPIConfig();
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...current, ...config }));
}
