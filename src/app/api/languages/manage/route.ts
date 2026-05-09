import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { addUserLanguage, removeUserLanguage } from "@/lib/db/queries/user-languages";

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const { id: userId } = auth.user;

  const { langCode, langName } = await request.json();
  if (!langCode || !langName) {
    return NextResponse.json({ error: "langCode and langName required" }, { status: 400 });
  }

  try {
    const lang = await addUserLanguage(userId, langCode, langName);
    return NextResponse.json(lang);
  } catch (e) {
    return NextResponse.json({ error: "Failed to add language" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const { id: userId } = auth.user;

  const { langCode } = await request.json();
  if (!langCode) {
    return NextResponse.json({ error: "langCode required" }, { status: 400 });
  }

  try {
    const ok = await removeUserLanguage(userId, langCode);
    return NextResponse.json({ ok });
  } catch (e) {
    return NextResponse.json({ error: "Failed to remove language" }, { status: 500 });
  }
}
