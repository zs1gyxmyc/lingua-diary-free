import { pgTable, serial, text, timestamp, integer, boolean } from "drizzle-orm/pg-core";
import type { InferSelectModel } from "drizzle-orm";
import { users } from "./users";

export const diaries = pgTable("diaries", {
  id: serial("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  inputLang: text("input_lang").notNull().default("zh"),
  grammarCorrection: text("grammar_correction"),
  grammarNotes: text("grammar_notes"),
  isLocked: boolean("is_locked").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export type Diary = InferSelectModel<typeof diaries>;
