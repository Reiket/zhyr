CREATE TABLE "winners" (
	"id" serial PRIMARY KEY NOT NULL,
	"giveaway_id" integer NOT NULL,
	"user_id" integer NOT NULL,
	"place" integer NOT NULL,
	"tickets" integer NOT NULL,
	"drawn_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "winners_giveaway_id_place_unique" UNIQUE("giveaway_id","place"),
	CONSTRAINT "winners_giveaway_id_user_id_unique" UNIQUE("giveaway_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "winners" ADD CONSTRAINT "winners_giveaway_id_giveaways_id_fk" FOREIGN KEY ("giveaway_id") REFERENCES "public"."giveaways"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "winners" ADD CONSTRAINT "winners_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;