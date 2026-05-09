import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import type { InferSelectModel } from "drizzle-orm";
import { users } from "./users";

export const userLanguages = pgTable("user_languages", {
  id: serial("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  langCode: text("lang_code").notNull(),
  langName: text("lang_name").notNull(),
  sortOrder: serial("sort_order"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type UserLanguage = InferSelectModel<typeof userLanguages>;
