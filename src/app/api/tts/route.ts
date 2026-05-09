import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { readTTSConfig } from "@/lib/server/ai-router";

const OPENAI_TTS_VOICES = ["alloy", "echo", "fable", "onyx", "nova", "shimmer"];

export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const text = searchParams.get("text");
  const lang = searchParams.get("lang") ?? "en";

  if (!text) return NextResponse.json({ error: "text required" }, { status: 400 });

  const clean = text.replace(/（[^）]+）/g, "").replace(/\[[^\]]+\]/g, "").replace(/[（）[\]]/g, "").trim().slice(0, 200);
  if (!clean) return NextResponse.json({ error: "empty text" }, { status: 400 });

  const ttsConfig = readTTSConfig(request);

  // Web Speech API — handled entirely client-side, server just returns a signal
  if (ttsConfig.provider === "webspeech") {
    return NextResponse.json({ provider: "webspeech", text: clean, lang });
  }

  // OpenAI TTS
  if (ttsConfig.provider === "openai" && ttsConfig.openaiKey) {
    try {
      const voice = OPENAI_TTS_VOICES.includes(ttsConfig.openaiVoice ?? "") ? ttsConfig.openaiVoice : "alloy";
      const res = await fetch("https://api.openai.com/v1/audio/speech", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${ttsConfig.openaiKey}`,
        },
        body: JSON.stringify({ model: "tts-1", input: clean, voice }),
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) {
        const err = await res.text();
        return NextResponse.json({ error: `OpenAI TTS error: ${err.slice(0, 100)}` }, { status: 502 });
      }
      const audioBuffer = await res.arrayBuffer();
      return new NextResponse(audioBuffer, {
        headers: { "Content-Type": "audio/mpeg", "Cache-Control": "public, max-age=3600" },
      });
    } catch {
      return NextResponse.json({ error: "OpenAI TTS failed" }, { status: 503 });
    }
  }

  // Default: Google Translate TTS (free, unofficial)
  try {
    const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(clean)}&tl=${lang}&client=tw-ob`;
    const res = await fetch(ttsUrl, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible)", Referer: "https://translate.google.com/" },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return NextResponse.json({ error: "TTS fetch failed" }, { status: 502 });
    const audioBuffer = await res.arrayBuffer();
    return new NextResponse(audioBuffer, {
      headers: { "Content-Type": "audio/mpeg", "Cache-Control": "public, max-age=3600" },
    });
  } catch {
    return NextResponse.json({ error: "TTS unavailable" }, { status: 503 });
  }
}
