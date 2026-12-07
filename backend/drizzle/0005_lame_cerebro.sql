ALTER TABLE "giveaways" ADD COLUMN "image" "bytea";--> statement-breakpoint
ALTER TABLE "giveaways" ADD COLUMN "image_type" text;--> statement-breakpoint
ALTER TABLE "giveaways" ADD COLUMN "telegram_message_id" integer;--> statement-breakpoint
ALTER TABLE "giveaways" ADD COLUMN "published_at" timestamp with time zone;