import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getDiaries } from "@/lib/db/queries/diaries";
import { createDiary } from "@/lib/db/queries/diaries";

export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const { id: userId } = auth.user;

  try {
    const list = await getDiaries(userId);
    return NextResponse.json(list);
  } catch (e) {
    return NextResponse.json({ error: "Failed to fetch diaries" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const { id: userId } = auth.user;

  const body = await request.json();
  const { content, inputLang, grammarCorrection, grammarNotes } = body;
  if (!content) {
    return NextResponse.json({ error: "content required" }, { status: 400 });
  }

  try {
    const diary = await createDiary({
      userId,
      content,
      inputLang: inputLang ?? "zh",
      grammarCorrection: grammarCorrection ?? null,
      grammarNotes: grammarNotes ?? null,
    });
    return NextResponse.json(diary);
  } catch (e) {
    return NextResponse.json({ error: "Failed to create diary" }, { status: 500 });
  }
}
