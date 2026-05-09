import { pgTable, serial, text, timestamp, integer } from "drizzle-orm/pg-core";
import type { InferSelectModel } from "drizzle-orm";
import { translations } from "./translations";

export const qaMessages = pgTable("qa_messages", {
  id: serial("id").primaryKey(),
  translationId: integer("translation_id")
    .notNull()
    .references(() => translations.id, { onDelete: "cascade" }),
  role: text("role").notNull(), // 'user' | 'assistant'
  content: text("content").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type QaMessage = InferSelectModel<typeof qaMessages>;
