import { eq } from "drizzle-orm";
import { db } from "../client";
import { userLanguages } from "../schema/user-languages";

const DEFAULT_LANGUAGES = [
  { langCode: "en", langName: "英语" },
  { langCode: "ja", langName: "日语" },
  { langCode: "ko", langName: "韩语" },
  { langCode: "es", langName: "西班牙语" },
];

export async function getUserLanguages(userId: string) {
  const rows = await db
    .select()
    .from(userLanguages)
    .where(eq(userLanguages.userId, userId))
    .orderBy(userLanguages.sortOrder);

  if (rows.length === 0) {
    // Seed defaults
    await db.insert(userLanguages).values(
      DEFAULT_LANGUAGES.map((l, i) => ({ userId, ...l, sortOrder: i + 1 }))
    );
    return db
      .select()
      .from(userLanguages)
      .where(eq(userLanguages.userId, userId))
      .orderBy(userLanguages.sortOrder);
  }
  return rows;
}

export async function addUserLanguage(userId: string, langCode: string, langName: string) {
  const existing = await db
    .select()
    .from(userLanguages)
    .where(eq(userLanguages.userId, userId));
  const alreadyExists = existing.find((l) => l.langCode === langCode);
  if (alreadyExists) return alreadyExists;

  const rows = await db
    .insert(userLanguages)
    .values({ userId, langCode, langName, sortOrder: existing.length + 1 })
    .returning();
  return rows[0];
}

export async function removeUserLanguage(userId: string, langCode: string) {
  const existing = await db
    .select()
    .from(userLanguages)
    .where(eq(userLanguages.userId, userId));
  const target = existing.find((l) => l.langCode === langCode);
  if (!target) return false;
  await db.delete(userLanguages).where(eq(userLanguages.id, target.id));
  return true;
}
