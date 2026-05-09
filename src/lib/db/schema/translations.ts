import { pgTable, serial, text, timestamp, integer } from "drizzle-orm/pg-core";
import type { InferSelectModel } from "drizzle-orm";
import { diaries } from "./diaries";

export const translations = pgTable("translations", {
  id: serial("id").primaryKey(),
  diaryId: integer("diary_id")
    .notNull()
    .references(() => diaries.id, { onDelete: "cascade" }),
  langCode: text("lang_code").notNull(),
  langName: text("lang_name").notNull(),
  translatedText: text("translated_text").notNull(),
  grammarNotes: text("grammar_notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Translation = InferSelectModel<typeof translations>;
