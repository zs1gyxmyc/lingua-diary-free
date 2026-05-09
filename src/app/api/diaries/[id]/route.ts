import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db/client";
import { diaries } from "@/lib/db/schema/diaries";
import { translations } from "@/lib/db/schema/translations";
import { qaMessages } from "@/lib/db/schema/qa-messages";
import { eq } from "drizzle-orm";
import { upsertTranslation } from "@/lib/db/queries/diaries";
import { readProviderConfig, aiChat } from "@/lib/server/ai-router";

const LANG_FULL_NAME: Record<string, string> = {
  en: "English", ja: "Japanese", ko: "Korean", es: "Spanish",
  fr: "French", de: "German", it: "Italian", pt: "Portuguese",
  ru: "Russian", ar: "Arabic", th: "Thai", zh: "Chinese",
};

// GET — fetch single diary with translations and QA
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const { id: userId } = auth.user;

  const { id } = await params;
  const diaryId = parseInt(id);
  if (isNaN(diaryId)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

  const [diary] = await db
    .select()
    .from(diaries)
    .where(eq(diaries.id, diaryId))
    .limit(1);

  if (!diary || diary.userId !== userId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const trans = await db
    .select()
    .from(translations)
    .where(eq(translations.diaryId, diaryId));

  // Attach QA messages to each translation
  const transWithQa = await Promise.all(
    trans.map(async (t) => {
      const qa = await db
        .select()
        .from(qaMessages)
        .where(eq(qaMessages.translationId, t.id));
      return { ...t, qa };
    })
  );

  return NextResponse.json({ ...diary, translations: transWithQa });
}

// DELETE — remove diary and all related data
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const { id: userId } = auth.user;

  const { id } = await params;
  const diaryId = parseInt(id);
  if (isNaN(diaryId)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

  const [diary] = await db
    .select()
    .from(diaries)
    .where(eq(diaries.id, diaryId))
    .limit(1);

  if (!diary || diary.userId !== userId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Cascade: delete QA → translations → diary
  const trans = await db.select().from(translations).where(eq(translations.diaryId, diaryId));
  for (const t of trans) {
    await db.delete(qaMessages).where(eq(qaMessages.translationId, t.id));
  }
  await db.delete(translations).where(eq(translations.diaryId, diaryId));
  await db.delete(diaries).where(eq(diaries.id, diaryId));

  return NextResponse.json({ ok: true });
}

// PATCH — update diary content and re-translate (available to all users)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const { id: userId } = auth.user;

  const { id } = await params;
  const diaryId = parseInt(id);
  if (isNaN(diaryId)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

  const [diary] = await db
    .select()
    .from(diaries)
    .where(eq(diaries.id, diaryId))
    .limit(1);

  if (!diary || diary.userId !== userId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { content, recordedAt } = await request.json();
  if (!content?.trim()) {
    return NextResponse.json({ error: "content required" }, { status: 400 });
  }

  // Build update — optionally allow custom recording timestamp
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const setPayload: any = { content: content.trim(), updatedAt: new Date() };
  if (recordedAt) {
    const d = new Date(recordedAt);
    if (!isNaN(d.getTime())) setPayload.createdAt = d;
  }

  // Update diary content
  await db
    .update(diaries)
    .set(setPayload)
    .where(eq(diaries.id, diaryId));

  // Re-translate all existing translations
  const existingTranslations = await db
    .select()
    .from(translations)
    .where(eq(translations.diaryId, diaryId));

  const retranslated: Array<{
    langCode: string; langName: string;
    translatedText: string; grammarNotes: string | null;
  }> = [];

  for (const trans of existingTranslations) {
    const fullName = LANG_FULL_NAME[trans.langCode] ?? trans.langName;
    const isJapanese = trans.langCode === "ja";

    const prompt = `Translate the following text into ${fullName}.${
      isJapanese
        ? " After each kanji or kanji group, add furigana in parentheses: 漢字（かんじ）."
        : ""
    }
Then provide grammar notes in Chinese (中文) explaining key grammar structures.
Return ONLY valid JSON: {"translatedText": "...", "grammarNotes": "..."}

Text: "${content.trim().replace(/"/g, '\\"')}"`;

    try {
      const aiConfig = readProviderConfig(request, "ai");
      const raw = await aiChat(aiConfig, [{ role: "user", content: prompt }]);
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      let translatedText = raw;
      let grammarNotes: string | null = null;
      if (jsonMatch) {
        try {
          const parsed = JSON.parse(jsonMatch[0]);
          translatedText = parsed.translatedText ?? raw;
          grammarNotes = parsed.grammarNotes ?? null;
        } catch { /* keep raw */ }
      }
      await upsertTranslation({ diaryId, langCode: trans.langCode, langName: trans.langName, translatedText, grammarNotes });
      retranslated.push({ langCode: trans.langCode, langName: trans.langName, translatedText, grammarNotes });
    } catch {
      retranslated.push({
        langCode: trans.langCode, langName: trans.langName,
        translatedText: trans.translatedText, grammarNotes: trans.grammarNotes,
      });
    }
  }

  const [updatedDiary] = await db.select().from(diaries).where(eq(diaries.id, diaryId)).limit(1);
  return NextResponse.json({ diary: updatedDiary, translations: retranslated });
}
