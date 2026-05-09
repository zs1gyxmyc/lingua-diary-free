import { request } from "./request";
import type { VocabWord } from "@/lib/db/schema/vocabulary";
export type { VocabWord };

export async function getVocabulary(langCode?: string): Promise<VocabWord[]> {
  const url = langCode ? `/api/vocabulary?lang=${langCode}` : "/api/vocabulary";
  const res = await request(url);
  if (!res.ok) throw new Error("Failed to fetch vocabulary");
  return res.json();
}

export async function saveWord(payload: {
  word: string;
  langCode: string;
  langName: string;
  pronunciation?: string;
  meaning: string;
  partOfSpeech?: string;
  exampleOriginal?: string;
  exampleTranslation?: string;
  sourceText?: string;
}): Promise<{ saved: boolean; id: number } | { error: string; code: number }> {
  const res = await request("/api/vocabulary", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (res.status === 402) return { error: "premium_required", code: 402 };
  if (!res.ok) throw new Error("Failed to save word");
  return res.json();
}

export async function deleteWord(id: number): Promise<void> {
  const res = await request("/api/vocabulary", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id }),
  });
  if (!res.ok) throw new Error("Failed to delete word");
}
