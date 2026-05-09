import { request } from "./request";

export interface UserLanguage {
  id: number;
  userId: string;
  langCode: string;
  langName: string;
  sortOrder: number;
  createdAt: string;
}

export async function getLanguages(): Promise<UserLanguage[]> {
  const res = await request("/api/languages");
  if (!res.ok) throw new Error("Failed to fetch languages");
  return res.json();
}

export async function addLanguage(langCode: string, langName: string): Promise<UserLanguage> {
  const res = await request("/api/languages/manage", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ langCode, langName }),
  });
  if (!res.ok) throw new Error("Failed to add language");
  return res.json();
}

export async function removeLanguage(langCode: string): Promise<void> {
  const res = await request("/api/languages/manage", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ langCode }),
  });
  if (!res.ok) throw new Error("Failed to remove language");
}
