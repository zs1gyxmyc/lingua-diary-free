import { request } from "./request";

export interface Diary {
  id: number;
  userId: string;
  content: string;
  inputLang: string;
  grammarCorrection: string | null;
  grammarNotes: string | null;
  isLocked: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Translation {
  id: number;
  diaryId: number;
  langCode: string;
  langName: string;
  translatedText: string;
  grammarNotes: string | null;
  createdAt: string;
  qa?: QaMessage[];
}

export interface QaMessage {
  id: number;
  translationId: number;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

export interface DiaryWithTranslations extends Diary {
  translations: Translation[];
}

export interface TranslateResult {
  diary: Diary;
  inputLang: string;
  grammarCorrection: string | null;
  grammarNotes: string | null;
  translations: Array<{
    langCode: string;
    langName: string;
    translatedText: string;
    grammarNotes: string | null;
    translationId: number;
  }>;
}

export async function getDiaries(): Promise<Diary[]> {
  const res = await request("/api/diaries");
  if (!res.ok) throw new Error("Failed to fetch diaries");
  return res.json();
}

export async function getDiary(id: number): Promise<DiaryWithTranslations> {
  const res = await request(`/api/diaries/${id}`);
  if (!res.ok) throw new Error("Failed to fetch diary");
  return res.json();
}

export async function translateDiary(
  content: string,
  languages: Array<{ langCode: string; langName: string }>,
  recordedAt?: string,
): Promise<TranslateResult> {
  const res = await request("/api/diaries/translate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content, languages, ...(recordedAt ? { recordedAt } : {}) }),
  });
  if (!res.ok) throw new Error("Translation failed");
  return res.json();
}

export async function deleteDiary(id: number): Promise<void> {
  const res = await request(`/api/diaries/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error("Failed to delete diary");
}

export async function updateDiary(
  id: number,
  content: string,
  recordedAt?: string
): Promise<{ diary: Diary; translations: Array<{ langCode: string; langName: string; translatedText: string; grammarNotes: string | null }> }> {
  const res = await request(`/api/diaries/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content, ...(recordedAt ? { recordedAt } : {}) }),
  });
  if (!res.ok) throw new Error("Failed to update diary");
  return res.json();
}

export async function refreshGrammar(translationId: number): Promise<string> {
  const res = await request("/api/diaries/grammar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ translationId }),
  });
  if (!res.ok) throw new Error("Failed to refresh grammar");
  const data = await res.json();
  return data.grammarNotes as string;
}

export async function clearQaMessages(translationId: number): Promise<void> {
  const res = await request("/api/diaries/qa", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ translationId }),
  });
  if (!res.ok) throw new Error("Failed to clear QA");
}

export async function deleteQaPair(translationId: number, pairIndex: number): Promise<void> {
  const res = await request("/api/diaries/qa", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ translationId, pairIndex }),
  });
  if (!res.ok) throw new Error("Failed to delete QA pair");
}

export async function askQuestion(
  translationId: number,
  question: string,
  onChunk: (chunk: string) => void,
  retryFromPairIndex?: number
): Promise<void> {
  const res = await request("/api/diaries/qa", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ translationId, question, retryFromPairIndex }),
  });
  if (!res.ok) throw new Error("QA request failed");

  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    onChunk(decoder.decode(value, { stream: true }));
  }
}

export async function lookupWord(
  word: string,
  langCode: string,
  langName: string,
  sentence?: string
): Promise<{
  pronunciation: string;
  meaning: string;
  partOfSpeech: string;
  examples: Array<{ original: string; translation: string }>;
}> {
  const res = await request("/api/word-lookup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ word, langCode, langName, sentence }),
  });
  if (!res.ok) throw new Error("Word lookup failed");
  return res.json();
}
