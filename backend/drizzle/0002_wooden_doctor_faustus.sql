ALTER TABLE "participants" ADD COLUMN "twitch_done" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "twitch_refresh_token" text;