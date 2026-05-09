import { type NextRequest, NextResponse } from "next/server";
import { currentUser } from "@clerk/nextjs/server";
import { requireAuth } from "@/lib/auth";
import { upsertUser } from "@/lib/db/queries";

/**
 * GET /api/user/profile
 * Returns the authenticated user's profile and upserts into local DB.
 */
export async function GET(_request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const clerkUser = await currentUser();

  const email = clerkUser?.emailAddresses?.[0]?.emailAddress ?? null;
  const name =
    clerkUser?.fullName ??
    clerkUser?.firstName ??
    clerkUser?.username ??
    null;
  const avatarUrl = clerkUser?.imageUrl ?? null;

  upsertUser({
    id: auth.user.id,
    email,
    name,
    avatarUrl,
  }).catch((err) => {
    console.error("[profile] upsertUser failed", err);
  });

  return NextResponse.json({
    ok: true,
    user: { id: auth.user.id, email, name, avatarUrl },
  });
}
