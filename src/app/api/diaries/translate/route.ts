import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { createDiary, upsertTranslation } from "@/lib/db/queries/diaries";
import { readProviderConfig, aiChat, myMemoryTranslate } from "@/lib/server/ai-router";

const LANG_FULL_NAME: Record<string, string> = {
  en: "English", ja: "Japanese", ko: "Korean", es: "Spanish",
  fr: "French", de: "German", it: "Italian", pt: "Portuguese",
  ru: "Russian", ar: "Arabic", th: "Thai", zh: "Chinese",
};
// ISO codes for MyMemory
const LANG_ISO: Record<string, string> = {
  en: "en-US", ja: "ja-JP", ko: "ko-KR", es: "es-ES",
  fr: "fr-FR", de: "de-DE", it: "it-IT", pt: "pt-PT",
  ru: "ru-RU", ar: "ar-SA", th: "th-TH", zh: "zh-CN",
};

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const { id: userId } = auth.user;

  const translationConfig = readProviderConfig(request, "translation");
  const aiConfig = readProviderConfig(request, "ai");

  const body = await request.json();
  const { content, languages, recordedAt } = body as {
    content: string;
    languages: Array<{ langCode: string; langName: string }>;
    recordedAt?: string;
  };

  if (!content || !languages?.length) {
    return NextResponse.json({ error: "content and languages required" }, { status: 400 });
  }

  // Detect language + grammar check (always uses AI config)
  const detectionPrompt = `Detect the language of this text. Return ONLY a JSON object with keys:
- "langCode": ISO 639-1 two-letter code (e.g. "zh", "en", "ja", "ko", "es")
- "isNonChinese": boolean — true if the input is NOT Chinese
- "grammarCorrection": if isNonChinese=true, provide corrected/optimized version of the text, otherwise null
- "grammarNotes": if isNonChinese=true, provide brief grammar notes about corrections made (in Chinese), otherwise null

Text: "${content.replace(/"/g, '\\"')}"`;

  let inputLang = "zh";
  let grammarCorrection: string | null = null;
  let grammarNotes: string | null = null;

  try {
    const raw = await aiChat(aiConfig, [{ role: "user", content: detectionPrompt }]);
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      inputLang = parsed.langCode ?? "zh";
      if (parsed.isNonChinese) {
        grammarCorrection = parsed.grammarCorrection ?? null;
        grammarNotes = parsed.grammarNotes ?? null;
      }
    }
  } catch { /* silent fallback */ }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const diaryPayload: any = { userId, content, inputLang, grammarCorrection, grammarNotes };
  if (recordedAt) {
    const d = new Date(recordedAt);
    if (!isNaN(d.getTime())) diaryPayload.createdAt = d;
  }
  const diary = await createDiary(diaryPayload);

  const results: Array<{
    langCode: string; langName: string;
    translatedText: string; grammarNotes: string | null; translationId: number;
  }> = [];

  for (const lang of languages) {
    const fullName = LANG_FULL_NAME[lang.langCode] ?? lang.langName;
    const isJapanese = lang.langCode === "ja";
    const isSameAsInput = lang.langCode === inputLang;

    try {
      let translatedText = "";
      let grammarNotesForLang: string | null = null;

      if (translationConfig.provider === "mymemory" && !isSameAsInput) {
        // MyMemory free translation
        const srcIso = LANG_ISO[inputLang] ?? inputLang;
        const tgtIso = LANG_ISO[lang.langCode] ?? lang.langCode;
        translatedText = await myMemoryTranslate(content, srcIso, tgtIso);
        // Generate grammar notes with AI config separately
        try {
          const notesPrompt = `Briefly explain key grammar points of this ${fullName} text in Chinese (中文), for a learner:\n"${translatedText}"`;
          grammarNotesForLang = await aiChat(aiConfig, [{ role: "user", content: notesPrompt }]);
        } catch { /* skip notes */ }
      } else {
        // AI translation (Eazo or custom)
        let userPrompt: string;
        if (isSameAsInput && grammarCorrection) {
          userPrompt = `The following text was written in ${fullName} with some grammatical or stylistic issues.
Optimized version: "${grammarCorrection}"
Provide JSON: {"translatedText": "<optimized version${isJapanese ? " with furigana 漢字（かんじ）" : ""}>", "grammarNotes": "<educational explanation in Chinese>"}`;
        } else {
          userPrompt = `Translate the following text into ${fullName}.${isJapanese ? " Add furigana after each kanji: 漢字（かんじ）." : ""}
Provide JSON: {"translatedText": "<${fullName} translation>", "grammarNotes": "<key grammar notes for Chinese learner in Chinese>"}
Text: "${content.replace(/"/g, '\\"')}"`;
        }
        const raw = await aiChat(translationConfig, [
          { role: "system", content: "You are an expert multilingual translator and language teacher." },
          { role: "user", content: userPrompt },
        ]);
        const jsonMatch = raw.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          try {
            const parsed = JSON.parse(jsonMatch[0]);
            translatedText = parsed.translatedText ?? raw;
            grammarNotesForLang = parsed.grammarNotes ?? null;
          } catch { translatedText = raw; }
        } else { translatedText = raw; }
      }

      const saved = await upsertTranslation({
        diaryId: diary.id, langCode: lang.langCode, langName: lang.langName,
        translatedText, grammarNotes: grammarNotesForLang,
      });
      results.push({ langCode: lang.langCode, langName: lang.langName, translatedText, grammarNotes: grammarNotesForLang, translationId: saved.id });
    } catch {
      results.push({ langCode: lang.langCode, langName: lang.langName, translatedText: "翻译暂时失败，请重试。", grammarNotes: null, translationId: -1 });
    }
  }

  return NextResponse.json({ diary, inputLang, grammarCorrection, grammarNotes, translations: results });
}
