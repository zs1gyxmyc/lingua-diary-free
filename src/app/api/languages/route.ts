import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getUserLanguages } from "@/lib/db/queries/user-languages";

export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const { id: userId } = auth.user;

  try {
    const langs = await getUserLanguages(userId);
    return NextResponse.json(langs);
  } catch (e) {
    return NextResponse.json({ error: "Failed to fetch languages" }, { status: 500 });
  }
}
