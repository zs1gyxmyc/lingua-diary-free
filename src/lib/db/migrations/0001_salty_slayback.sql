ALTER TABLE "activation_codes" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "activation_codes" CASCADE;--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "email" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "password_hash" text;