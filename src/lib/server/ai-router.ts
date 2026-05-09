// Server-side AI/API call helpers — routes to different providers based on config headers
// The client sends provider config via x-*-config headers (JSON, base64 encoded)

import { type NextRequest } from "next/server";

export interface ProviderConfig {
  provider: "custom" | "mymemory" | "freedict";
  baseUrl?: string;
  apiKey?: string;
  model?: string;
}

export interface TTSConfig {
  provider: "google" | "webspeech" | "openai";
  openaiKey?: string;
  openaiVoice?: string;
}

/** Read provider config from the x-translation-config / x-ai-config / x-dict-config headers */
export function readProviderConfig(request: NextRequest, type: "translation" | "ai" | "dict"): ProviderConfig {
  const headerName = `x-${type}-config`;
  const raw = request.headers.get(headerName);
  if (!raw) return { provider: "custom" };
  try {
    return JSON.parse(Buffer.from(raw, "base64").toString("utf8"));
  } catch {
    return { provider: "custom" };
  }
}

export function readTTSConfig(request: NextRequest): TTSConfig {
  const raw = request.headers.get("x-tts-config");
  if (!raw) return { provider: "google" };
  try {
    return JSON.parse(Buffer.from(raw, "base64").toString("utf8"));
  } catch {
    return { provider: "google" };
  }
}

/** Chat completion — calls custom OpenAI-compatible endpoint */
export async function aiChat(
  config: ProviderConfig,
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>,
): Promise<string> {
  if (!config.apiKey || !config.baseUrl) {
    throw new Error("请先在设置中配置 AI API Key 和 Base URL");
  }

  const baseUrl = config.baseUrl.replace(/\/$/, "");
  const model = config.model || "gpt-4o-mini";
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({ model, messages }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`AI 调用失败 ${res.status}: ${err.slice(0, 200)}`);
  }
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? "";
}

/** MyMemory free translation (no key required, 1000 req/day per IP) */
export async function myMemoryTranslate(text: string, sourceLang: string, targetLang: string): Promise<string> {
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${sourceLang}|${targetLang}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error("MyMemory error");
  const data = await res.json();
  if (data.responseStatus !== 200) throw new Error("MyMemory: " + data.responseMessage);
  return data.responseData.translatedText as string;
}

/** Streaming chat — yields text chunks */
export async function aiChatStream(
  config: ProviderConfig,
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>,
): Promise<AsyncIterable<string>> {
  if (!config.apiKey || !config.baseUrl) {
    throw new Error("请先在设置中配置 AI API Key 和 Base URL");
  }

  const baseUrl = config.baseUrl.replace(/\/$/, "");
  const model = config.model || "gpt-4o-mini";
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({ model, messages, stream: true }),
  });
  if (!res.ok || !res.body) throw new Error(`AI 流式调用失败 ${res.status}`);

  return (async function* () {
    const reader = res.body!.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        const payload = line.slice(6).trim();
        if (payload === "[DONE]") return;
        try {
          const obj = JSON.parse(payload);
          const delta = obj.choices?.[0]?.delta?.content ?? "";
          if (delta) yield delta;
        } catch { /* skip */ }
      }
    }
  })();
}

export async function freeDictLookup(word: string): Promise<{
  pronunciation: string;
  meaning: string;
  partOfSpeech: string;
  examples: Array<{ original: string; translation: string }>;
} | null> {
  try {
    const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`, {
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const entry = data[0];
    if (!entry) return null;

    const phonetic = entry.phonetic ?? entry.phonetics?.find((p: { text?: string }) => p.text)?.text ?? "";
    const meanings = entry.meanings ?? [];
    const firstMeaning = meanings[0];
    const partOfSpeech = firstMeaning?.partOfSpeech ?? "";
    const defs = firstMeaning?.definitions ?? [];
    const meaning = defs[0]?.definition ?? "";
    const examples = defs
      .filter((d: { example?: string }) => d.example)
      .slice(0, 2)
      .map((d: { example: string }) => ({ original: d.example, translation: "" }));

    return { pronunciation: phonetic, meaning, partOfSpeech, examples };
  } catch {
    return null;
  }
}
