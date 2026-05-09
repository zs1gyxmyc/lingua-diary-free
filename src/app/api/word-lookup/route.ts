import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { readProviderConfig, aiChat, freeDictLookup } from "@/lib/server/ai-router";

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const dictConfig = readProviderConfig(request, "dict");
  const { word, langCode, langName, sentence } = await request.json();
  if (!word || !langCode) {
    return NextResponse.json({ error: "word and langCode required" }, { status: 400 });
  }

  // Try Free Dictionary API for English words (when dict provider is "freedict")
  if (dictConfig.provider === "freedict" && langCode === "en") {
    const result = await freeDictLookup(word);
    if (result) return NextResponse.json(result);
    // Fallback to AI if freedict fails
  }

  // AI-based lookup (Eazo or custom)
  const prompt = `For the ${langName ?? langCode} word/phrase: "${word}"
${sentence ? `Context sentence: "${sentence}"` : ""}

Analyze the word and provide a JSON response with:
- "pronunciation": IPA pronunciation or romanization (e.g., hiragana for Japanese, romanization for Korean)
- "meaning": Chinese translation/meaning
- "partOfSpeech": part of speech in Chinese (e.g., 名词, 动词, 形容词)
- "baseForm": if this word is an inflected form (conjugated verb, comparative adjective, plural noun, etc.), provide the base/dictionary form here; otherwise null
- "inflectionNote": if baseForm is provided, briefly describe the inflection in Chinese (e.g., "过去式", "现在进行时", "第三人称单数", "复数形式", "比较级"); otherwise null
- "examples": array of 2 example sentences, each with "original" (in ${langName ?? langCode}) and "translation" (Chinese)

Return ONLY valid JSON.`;

  try {
    const raw = await aiChat(dictConfig, [{ role: "user", content: prompt }]);
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return NextResponse.json(JSON.parse(jsonMatch[0]));
    }
    return NextResponse.json({ error: "Parse error" }, { status: 500 });
  } catch {
    return NextResponse.json({ error: "Failed to fetch word details" }, { status: 500 });
  }
}
