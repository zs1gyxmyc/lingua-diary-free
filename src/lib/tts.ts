// TTS engine — singleton Audio element, session-based cancellation
// Supports: Google TTS (server), Web Speech API (browser), OpenAI TTS (server)
import { request } from "@/lib/api/request";
import { loadAPIConfig } from "@/lib/api-config";

export const LANG_TTS_CODE: Record<string, string> = {
  en: "en", ja: "ja", ko: "ko", es: "es",
  fr: "fr", de: "de", it: "it", pt: "pt",
  ru: "ru", ar: "ar", th: "th", zh: "zh-CN",
};
// BCP-47 codes for Web Speech API
const LANG_BCP47: Record<string, string> = {
  en: "en-US", ja: "ja-JP", ko: "ko-KR", es: "es-ES",
  fr: "fr-FR", de: "de-DE", it: "it-IT", pt: "pt-PT",
  ru: "ru-RU", ar: "ar-SA", th: "th-TH", zh: "zh-CN",
};

// ─── Singleton audio element ─────────────────────────────────────────────────
let _el: HTMLAudioElement | null = null;
function getAudio(): HTMLAudioElement {
  if (!_el && typeof window !== "undefined") { _el = new Audio(); _el.preload = "auto"; }
  return _el!;
}

let _session = 0;

export function stopSpeaking(): void {
  _session++;
  if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();
  const el = _el;
  if (el) {
    el.onended = null; el.onerror = null; el.onratechange = null; el.oncanplay = null;
    try { el.pause(); } catch { /* noop */ }
    try { el.src = ""; } catch { /* noop */ }
  }
}

export function setPlaybackRate(rate: number): void {
  if (_el) _el.playbackRate = Math.max(0.5, Math.min(2, rate));
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
function stripAnnotations(text: string): string {
  return text.replace(/（[^）]+）/g, "").replace(/\[[^\]]+\]/g, "").replace(/[（）[\]]/g, "").trim();
}

export function splitChunks(text: string, max = 180): string[] {
  const t = stripAnnotations(text);
  if (!t) return [];

  // Primary split: sentence-ending punctuation across all supported languages
  // Covers: CJK, Latin, Arabic, Thai, Korean, ellipsis, newlines
  const primaryPunct = /([。！？…\n\.!?؟।\u0E2F\u0E46]+\s*)/g;

  // Split on primary punctuation, keeping the delimiter attached to the preceding segment
  const primary: string[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = primaryPunct.exec(t)) !== null) {
    const segment = t.slice(last, m.index + m[0].length).trim();
    if (segment) primary.push(segment);
    last = m.index + m[0].length;
  }
  if (last < t.length) {
    const tail = t.slice(last).trim();
    if (tail) primary.push(tail);
  }

  // If no primary splits found, try comma/semicolon — but merge aggressively to avoid tiny fragments
  const pieces = primary.length > 1 ? primary : (() => {
    const commaParts = t.split(/(?<=[,，；;、])\s*/);
    if (commaParts.length <= 1) return commaParts;
    // Merge fragments until each is at least 15 chars (non-space)
    const out: string[] = [];
    let buf = "";
    for (const p of commaParts) {
      const s = p.trim(); if (!s) continue;
      buf = buf ? buf + " " + s : s;
      if (buf.replace(/\s/g, "").length >= 15) { out.push(buf); buf = ""; }
    }
    if (buf) out.push(buf);
    return out.length > 1 ? out : [t];
  })();

  // If still just one piece and it's long, split by max length at word boundaries
  if (pieces.length <= 1) {
    if (t.length <= max) return [t];
    const out: string[] = [];
    let buf = "";
    for (const word of t.split(/\s+/)) {
      if (buf && buf.length + 1 + word.length > max) { out.push(buf); buf = word; }
      else { buf = buf ? buf + " " + word : word; }
    }
    if (buf) out.push(buf);
    return out.length ? out : [t];
  }

  // Merge very short segments (< 8 chars) with the next one to avoid single-character "sentences"
  const merged: string[] = [];
  let pending = "";
  for (const p of pieces) {
    const s = p.trim();
    if (!s) continue;
    if (pending) {
      if (pending.replace(/\s/g, "").length < 8) {
        pending = pending + " " + s;
      } else {
        merged.push(pending);
        pending = s;
      }
    } else {
      pending = s;
    }
  }
  if (pending) merged.push(pending);

  return merged.length ? merged : [t];
}

// Build request headers with TTS config for server routing
function buildTTSHeaders(): Record<string, string> {
  const config = loadAPIConfig();
  const ttsConf = {
    provider: config.ttsProvider,
    openaiKey: config.ttsOpenAIKey || undefined,
    openaiVoice: config.ttsOpenAIVoice || "alloy",
  };
  return { "x-tts-config": btoa(JSON.stringify(ttsConf)) };
}

// Build request headers with provider config for AI calls
export function buildAIHeaders(type: "translation" | "ai" | "dict"): Record<string, string> {
  const config = loadAPIConfig();
  let conf: object;
  if (type === "translation") {
    conf = { provider: config.translationProvider, baseUrl: config.translationCustomBaseUrl, apiKey: config.translationCustomKey, model: config.translationCustomModel };
  } else if (type === "ai") {
    conf = { provider: config.aiProvider, baseUrl: config.aiCustomBaseUrl, apiKey: config.aiCustomKey, model: config.aiCustomModel };
  } else {
    conf = { provider: config.dictProvider, baseUrl: config.dictCustomBaseUrl, apiKey: config.dictCustomKey, model: config.dictCustomModel };
  }
  return { [`x-${type}-config`]: btoa(JSON.stringify(conf)) };
}

// ─── Web Speech API playback ──────────────────────────────────────────────────
function speakWebSpeech(text: string, langCode: string, rate: number, sid: number): Promise<"ok" | "cancelled"> {
  return new Promise((resolve) => {
    if (_session !== sid || !("speechSynthesis" in window)) { resolve("ok"); return; }
    const utt = new SpeechSynthesisUtterance(text);
    utt.lang = LANG_BCP47[langCode] ?? langCode;
    utt.rate = Math.max(0.5, Math.min(2, rate));
    utt.onend = () => resolve(_session === sid ? "ok" : "cancelled");
    utt.onerror = () => resolve(_session === sid ? "ok" : "cancelled");
    window.speechSynthesis.speak(utt);
    // Poll for cancellation
    const poll = setInterval(() => {
      if (_session !== sid) { clearInterval(poll); window.speechSynthesis.cancel(); resolve("cancelled"); }
    }, 150);
    utt.onend = () => { clearInterval(poll); resolve(_session === sid ? "ok" : "cancelled"); };
  });
}

// ─── Audio blob playback ──────────────────────────────────────────────────────
function playBlob(blob: Blob, rate: number, sid: number): Promise<"ok" | "cancelled"> {
  return new Promise((resolve) => {
    if (_session !== sid) { resolve("cancelled"); return; }
    const url = URL.createObjectURL(blob);
    const el = getAudio();
    el.onended = null; el.onerror = null;
    const clampedRate = Math.max(0.5, Math.min(2, rate));

    const cleanup = () => {
      el.onratechange = null;
      el.oncanplay = null;
      try { URL.revokeObjectURL(url); } catch { /* noop */ }
    };

    // Guard: whenever the browser resets playbackRate, put it back
    el.onratechange = () => {
      if (Math.abs(el.playbackRate - clampedRate) > 0.01) {
        el.playbackRate = clampedRate;
      }
    };

    el.onended = () => { el.onended = null; el.onerror = null; cleanup(); resolve(_session === sid ? "ok" : "cancelled"); };
    el.onerror = () => { el.onended = null; el.onerror = null; cleanup(); resolve(_session === sid ? "ok" : "cancelled"); };

    el.src = url;
    el.load();
    el.playbackRate = clampedRate;

    el.oncanplay = () => {
      el.oncanplay = null;
      el.playbackRate = clampedRate;
    };

    el.play()
      .then(() => { el.playbackRate = clampedRate; })
      .catch(() => { el.onended = null; el.onerror = null; cleanup(); resolve(_session === sid ? "ok" : "cancelled"); });
  });
}

// ─── Fetch + play one chunk ───────────────────────────────────────────────────
async function playChunk(text: string, langCode: string, rate: number, sid: number): Promise<"ok" | "cancelled"> {
  if (_session !== sid || !text.trim()) return "cancelled";

  const config = loadAPIConfig();

  // Web Speech — no server call needed
  if (config.ttsProvider === "webspeech") {
    return speakWebSpeech(text, langCode, rate, sid);
  }

  const lang = LANG_TTS_CODE[langCode] ?? langCode;
  const headers = buildTTSHeaders();
  let res: Response;
  try {
    res = await request(`/api/tts?text=${encodeURIComponent(text)}&lang=${lang}`, { headers });
  } catch { return "ok"; }

  if (_session !== sid) return "cancelled";

  // Server signals to use Web Speech (shouldn't happen since we check above, but just in case)
  if (res.headers.get("content-type")?.includes("application/json")) {
    const data = await res.json();
    if (data.provider === "webspeech") return speakWebSpeech(data.text, langCode, rate, sid);
    return "ok";
  }

  if (!res.ok) return "ok";

  let blob: Blob;
  try { blob = await res.blob(); } catch { return "ok"; }
  if (_session !== sid) return "cancelled";
  return playBlob(blob, rate, sid);
}

// ─── Public: speak one text ───────────────────────────────────────────────────
export function speakText(text: string, langCode: string, rate = 1, onEnd?: () => void): () => void {
  _session++;
  const sid = _session;
  const el = _el;
  if (el) { el.onended = null; el.onerror = null; try { el.pause(); } catch { /* noop */ } try { el.src = ""; } catch { /* noop */ } }
  if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();

  (async () => {
    for (const chunk of splitChunks(text)) {
      if (_session !== sid) return;
      const r = await playChunk(chunk, langCode, rate, sid);
      if (r === "cancelled") return;
    }
    if (_session === sid) onEnd?.();
  })();

  return () => { if (_session === sid) stopSpeaking(); };
}

// ─── Public: playlist TTS ─────────────────────────────────────────────────────
export function speakPlaylist(
  items: Array<{ text: string; langCode: string }>,
  rate: number,
  loop: boolean,
  onItemStart: (index: number) => void,
  onEnd: () => void,
  onSentenceStart?: (itemIndex: number, sentenceIndex: number) => void,
  onSentenceEnd?: (itemIndex: number, sentenceIndex: number) => void,
): () => void {
  _session++;
  const sid = _session;
  const el = _el;
  if (el) { el.onended = null; el.onerror = null; try { el.pause(); } catch { /* noop */ } try { el.src = ""; } catch { /* noop */ } }
  if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();

  async function runFrom(startIdx: number): Promise<void> {
    for (let i = startIdx; i < items.length; i++) {
      if (_session !== sid) return;
      onItemStart(i);
      const chunks = splitChunks(items[i].text);
      for (let ci = 0; ci < chunks.length; ci++) {
        if (_session !== sid) return;
        onSentenceStart?.(i, ci);
        const r = await playChunk(chunks[ci], items[i].langCode, rate, sid);
        if (r === "cancelled") return;
        onSentenceEnd?.(i, ci);
      }
    }
    if (_session !== sid) return;
    if (loop) await runFrom(0);
    else onEnd();
  }

  runFrom(0);
  return () => { if (_session === sid) stopSpeaking(); };
}
