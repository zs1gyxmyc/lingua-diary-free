import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db/client";
import { diaries } from "@/lib/db/schema/diaries";
import { eq, and } from "drizzle-orm";

// PATCH /api/diaries/lock — lock/unlock one diary or all
export async function PATCH(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const { id: userId } = auth.user;

  const { diaryId, locked } = await request.json();
  // diaryId = number → single diary; diaryId = "all" → all diaries

  if (diaryId === "all") {
    await db.update(diaries)
      .set({ isLocked: locked })
      .where(eq(diaries.userId, userId));
    return NextResponse.json({ ok: true, scope: "all", locked });
  }

  if (typeof diaryId !== "number") {
    return NextResponse.json({ error: "diaryId required" }, { status: 400 });
  }

  await db.update(diaries)
    .set({ isLocked: locked })
    .where(and(eq(diaries.id, diaryId), eq(diaries.userId, userId)));

  return NextResponse.json({ ok: true, diaryId, locked });
}
