ALTER TABLE "participants" ADD COLUMN "telegram_done" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "participants" ADD COLUMN "qualified" boolean DEFAULT false NOT NULL;--> statement-breakpoint
UPDATE "participants" SET "telegram_done" = true;
--> statement-breakpoint
UPDATE "participants" p SET "qualified" = (p."telegram_done" AND (NOT g."twitch_enabled" OR p."twitch_done") AND (jsonb_array_length(g."socials") = 0 OR p."extra_done")) FROM "giveaways" g WHERE g."id" = p."giveaway_id";
--> statement-breakpoint
UPDATE "participants" p SET "referral_tickets" = (SELECT count(*) FROM "participants" r WHERE r."giveaway_id" = p."giveaway_id" AND r."referred_by" = p."user_id" AND r."qualified");
