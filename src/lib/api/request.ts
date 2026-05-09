import { loadAPIConfig } from "@/lib/api-config";

/**
 * Drop-in replacement for `fetch` that automatically injects
 * API provider config headers (base64 JSON, read by API routes).
 * Clerk auth is handled automatically via cookies — no manual header needed.
 */
export async function request(
  input: RequestInfo | URL,
  init: RequestInit = {},
): Promise<Response> {
  let providerHeaders: Record<string, string> = {};
  try {
    const config = loadAPIConfig();
    const encode = (obj: object) => btoa(JSON.stringify(obj));
    providerHeaders = {
      "x-translation-config": encode({
        provider: config.translationProvider,
        baseUrl: config.translationCustomBaseUrl,
        apiKey: config.translationCustomKey,
        model: config.translationCustomModel,
      }),
      "x-ai-config": encode({
        provider: config.aiProvider,
        baseUrl: config.aiCustomBaseUrl,
        apiKey: config.aiCustomKey,
        model: config.aiCustomModel,
      }),
      "x-dict-config": encode({
        provider: config.dictProvider,
        baseUrl: config.dictCustomBaseUrl,
        apiKey: config.dictCustomKey,
        model: config.dictCustomModel,
      }),
      "x-tts-config": encode({
        provider: config.ttsProvider,
        openaiKey: config.ttsOpenAIKey || undefined,
        openaiVoice: config.ttsOpenAIVoice || "alloy",
      }),
    };
  } catch { /* loadAPIConfig may fail during SSR */ }

  return fetch(input, {
    ...init,
    headers: {
      ...providerHeaders,
      ...init.headers,
    },
  });
}
