import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db/client";
import { diaries } from "@/lib/db/schema/diaries";
import { translations } from "@/lib/db/schema/translations";
import { eq, desc } from "drizzle-orm";

export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const { id: userId } = auth.user;

  const { searchParams } = new URL(request.url);
  const from = searchParams.get("from"); // ISO date string, optional
  const to = searchParams.get("to");     // ISO date string, optional

  const allDiaries = await db
    .select()
    .from(diaries)
    .where(eq(diaries.userId, userId))
    .orderBy(desc(diaries.createdAt));

  // Filter by date range if provided
  const filtered = allDiaries.filter((d) => {
    const t = new Date(d.createdAt).getTime();
    if (from && t < new Date(from).getTime()) return false;
    if (to && t > new Date(to).getTime()) return false;
    return true;
  });

  // Fetch translations for each diary
  const result = await Promise.all(
    filtered.map(async (diary) => {
      const trans = await db
        .select({
          langCode: translations.langCode,
          langName: translations.langName,
          translatedText: translations.translatedText,
          grammarNotes: translations.grammarNotes,
        })
        .from(translations)
        .where(eq(translations.diaryId, diary.id));
      return {
        id: diary.id,
        content: diary.content,
        isLocked: diary.isLocked,
        createdAt: diary.createdAt,
        translations: trans,
      };
    })
  );

  return NextResponse.json({ diaries: result, exportedAt: new Date().toISOString() });
}
