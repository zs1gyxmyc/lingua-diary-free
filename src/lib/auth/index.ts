import { cookies } from "next/headers";
import { verifyToken } from "./jwt";
import { NextResponse } from "next/server";

export async function requireAuth(): Promise<
  { ok: true; user: { id: string; email: string } } |
  { ok: false; response: NextResponse }
> {
  const cookieStore = await cookies();
  const token = cookieStore.get("auth_token")?.value;

  if (!token) {
    return { ok: false, response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }

  const payload = verifyToken(token);
  if (!payload) {
    return { ok: false, response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }

  return { ok: true, user: { id: payload.id, email: payload.email } };
}
