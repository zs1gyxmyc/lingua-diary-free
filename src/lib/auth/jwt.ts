import jwt from "jsonwebtoken";

const SECRET = process.env.JWT_SECRET || "lingua-diary-secret-change-in-production";

export function signToken(payload: { id: string; email: string }): string {
  return jwt.sign(payload, SECRET, { expiresIn: "30d" });
}

export function verifyToken(token: string): { id: string; email: string } | null {
  try {
    return jwt.verify(token, SECRET) as { id: string; email: string };
  } catch {
    return null;
  }
}
