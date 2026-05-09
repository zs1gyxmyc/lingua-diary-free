import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { readProviderConfig, aiChat } from "@/lib/server/ai-router";
import { db } from "@/lib/db/client";
import { translations } from "@/lib/db/schema/translations";
import { diaries } from "@/lib/db/schema/diaries";
import { eq } from "drizzle-orm";

const LANG_FULL_NAME: Record<string, string> = {
  en: "English", ja: "Japanese", ko: "Korean", es: "Spanish",
  fr: "French", de: "German", it: "Italian", pt: "Portuguese",
  ru: "Russian", ar: "Arabic", th: "Thai", zh: "Chinese",
};

// POST — refresh grammar notes for a single translation
export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const { id: userId } = auth.user;
  const aiConfig = readProviderConfig(request, "ai");

  const { translationId } = await request.json();
  if (!translationId) {
    return NextResponse.json({ error: "translationId required" }, { status: 400 });
  }

  // Verify ownership
  const [transRow] = await db
    .select()
    .from(translations)
    .where(eq(translations.id, translationId))
    .limit(1);
  if (!transRow) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const [diaryRow] = await db
    .select()
    .from(diaries)
    .where(eq(diaries.id, transRow.diaryId))
    .limit(1);
  if (!diaryRow || diaryRow.userId !== userId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const fullName = LANG_FULL_NAME[transRow.langCode] ?? transRow.langName;
  const prompt = `You are an expert ${fullName} language teacher. Analyze the following ${fullName} text (which is a translation of a Chinese diary entry) and provide detailed grammar notes in Chinese (中文). Cover key grammar structures, vocabulary choices, and language points that would be educational for a Chinese learner of ${fullName}. Be specific and reference actual sentences.

${fullName} text:
"${transRow.translatedText}"

Provide only the grammar notes, no preamble.`;

  const newNotes = await aiChat(aiConfig, [{ role: "user", content: prompt }]);

  await db
    .update(translations)
    .set({ grammarNotes: newNotes })
    .where(eq(translations.id, translationId));

  return NextResponse.json({ grammarNotes: newNotes });
}
