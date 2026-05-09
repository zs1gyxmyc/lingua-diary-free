import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import type { InferSelectModel } from "drizzle-orm";

export const vocabulary = pgTable("vocabulary", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  word: text("word").notNull(),
  langCode: text("lang_code").notNull(),
  langName: text("lang_name").notNull(),
  pronunciation: text("pronunciation"),
  meaning: text("meaning").notNull(),
  partOfSpeech: text("part_of_speech"),
  exampleOriginal: text("example_original"),
  exampleTranslation: text("example_translation"),
  sourceText: text("source_text"),       // the sentence it came from
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type VocabWord = InferSelectModel<typeof vocabulary>;
