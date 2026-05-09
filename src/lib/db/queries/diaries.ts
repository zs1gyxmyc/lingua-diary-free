import { desc, eq } from "drizzle-orm";
import { db } from "../client";
import { diaries } from "../schema/diaries";
import { translations } from "../schema/translations";
import { qaMessages } from "../schema/qa-messages";

export async function getDiaries(userId: string) {
  return db
    .select()
    .from(diaries)
    .where(eq(diaries.userId, userId))
    .orderBy(desc(diaries.createdAt));
}

export async function getDiaryById(id: number, userId: string) {
  const rows = await db
    .select()
    .from(diaries)
    .where(eq(diaries.id, id))
    .limit(1);
  const diary = rows[0];
  if (!diary || diary.userId !== userId) return null;
  return diary;
}

export async function createDiary(data: {
  userId: string;
  content: string;
  inputLang: string;
  grammarCorrection?: string | null;
  grammarNotes?: string | null;
}) {
  const rows = await db.insert(diaries).values(data).returning();
  return rows[0];
}

export async function deleteDiary(id: number, userId: string) {
  const rows = await db
    .delete(diaries)
    .where(eq(diaries.id, id))
    .returning({ id: diaries.id, userId: diaries.userId });

  const row = rows[0];
  if (!row) return false;
  return row.userId === userId;
}

export async function getTranslationsForDiary(diaryId: number) {
  return db
    .select()
    .from(translations)
    .where(eq(translations.diaryId, diaryId))
    .orderBy(translations.id);
}

export async function upsertTranslation(data: {
  diaryId: number;
  langCode: string;
  langName: string;
  translatedText: string;
  grammarNotes?: string | null;
}) {
  const existing = await db
    .select()
    .from(translations)
    .where(eq(translations.diaryId, data.diaryId))
    .then((rows) => rows.find((r) => r.langCode === data.langCode));

  if (existing) {
    const rows = await db
      .update(translations)
      .set({
        translatedText: data.translatedText,
        grammarNotes: data.grammarNotes ?? null,
      })
      .where(eq(translations.id, existing.id))
      .returning();
    return rows[0];
  }
  const rows = await db.insert(translations).values(data).returning();
  return rows[0];
}

export async function getQaMessages(translationId: number) {
  return db
    .select()
    .from(qaMessages)
    .where(eq(qaMessages.translationId, translationId))
    .orderBy(qaMessages.createdAt);
}

export async function addQaMessage(data: {
  translationId: number;
  role: "user" | "assistant";
  content: string;
}) {
  const rows = await db.insert(qaMessages).values(data).returning();
  return rows[0];
}

export async function deleteQaMessagePair(translationId: number, pairIndex: number) {
  // pairIndex = 0-based index of the Q&A pair (user msg + assistant msg)
  const all = await getQaMessages(translationId);
  // Each pair occupies 2 slots: user at pairIndex*2, assistant at pairIndex*2+1
  const userMsg = all[pairIndex * 2];
  const assistantMsg = all[pairIndex * 2 + 1];
  const ids = [userMsg?.id, assistantMsg?.id].filter(Boolean) as number[];
  if (ids.length === 0) return;
  for (const msgId of ids) {
    await db.delete(qaMessages).where(eq(qaMessages.id, msgId));
  }
}

export async function updateQaMessage(messageId: number, content: string) {
  const rows = await db
    .update(qaMessages)
    .set({ content })
    .where(eq(qaMessages.id, messageId))
    .returning();
  return rows[0];
}

export async function getQaMessageById(messageId: number) {
  const rows = await db
    .select()
    .from(qaMessages)
    .where(eq(qaMessages.id, messageId))
    .limit(1);
  return rows[0] ?? null;
}
