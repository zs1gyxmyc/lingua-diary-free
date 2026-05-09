import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

export interface User {
  id: string;
}

export interface AuthResult {
  ok: true;
  user: User;
  response?: never;
}

export interface AuthFailure {
  ok: false;
  response: NextResponse;
  user?: never;
}

export async function requireAuth(): Promise<AuthResult | AuthFailure> {
  const { userId } = await auth();
  if (!userId) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  return { ok: true, user: { id: userId } };
}
