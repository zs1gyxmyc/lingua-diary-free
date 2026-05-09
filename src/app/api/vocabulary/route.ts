import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db/client";
import { vocabulary } from "@/lib/db/schema/vocabulary";
import { eq, and, desc } from "drizzle-orm";

// GET — list all vocab, optionally filtered by langCode
export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const { id: userId } = auth.user;

  const { searchParams } = new URL(request.url);
  const langCode = searchParams.get("lang");

  const rows = await db
    .select()
    .from(vocabulary)
    .where(
      langCode
        ? and(eq(vocabulary.userId, userId), eq(vocabulary.langCode, langCode))
        : eq(vocabulary.userId, userId)
    )
    .orderBy(desc(vocabulary.createdAt));

  return NextResponse.json(rows);
}

// POST — save a word
export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const { id: userId } = auth.user;

  const body = await request.json();
  const { word, langCode, langName, pronunciation, meaning, partOfSpeech, exampleOriginal, exampleTranslation, sourceText } = body;

  if (!word || !langCode || !meaning) {
    return NextResponse.json({ error: "word, langCode, meaning required" }, { status: 400 });
  }

  // Check if already saved (same word + langCode)
  const existing = await db
    .select({ id: vocabulary.id })
    .from(vocabulary)
    .where(and(eq(vocabulary.userId, userId), eq(vocabulary.langCode, langCode), eq(vocabulary.word, word)))
    .limit(1);

  if (existing.length > 0) {
    return NextResponse.json({ saved: false, message: "already_saved", id: existing[0].id });
  }

  const [inserted] = await db
    .insert(vocabulary)
    .values({ userId, word, langCode, langName, pronunciation: pronunciation ?? null, meaning, partOfSpeech: partOfSpeech ?? null, exampleOriginal: exampleOriginal ?? null, exampleTranslation: exampleTranslation ?? null, sourceText: sourceText ?? null })
    .returning();

  return NextResponse.json({ saved: true, id: inserted.id });
}

// DELETE — remove a saved word by id
export async function DELETE(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const { id: userId } = auth.user;

  const { id } = await request.json();
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  await db
    .delete(vocabulary)
    .where(and(eq(vocabulary.id, id), eq(vocabulary.userId, userId)));

  return NextResponse.json({ ok: true });
}
