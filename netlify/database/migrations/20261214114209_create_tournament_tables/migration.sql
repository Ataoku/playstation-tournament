CREATE TABLE "categories" (
	"id" text PRIMARY KEY,
	"name" text NOT NULL,
	"title" text NOT NULL,
	"info" text,
	"opening_meeting" text,
	"has_departments" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "matches" (
	"id" serial PRIMARY KEY,
	"code" text NOT NULL UNIQUE,
	"category_id" text NOT NULL,
	"match_no" integer NOT NULL,
	"stage" text NOT NULL,
	"group_name" text,
	"bracket_key" text,
	"match_date" date NOT NULL,
	"time_slot" text NOT NULL,
	"console" text NOT NULL,
	"player1_id" integer,
	"player2_id" integer,
	"player1_source" text,
	"player2_source" text,
	"score1" integer,
	"score2" integer,
	"winner_id" integer,
	"notes" text,
	"excel_row" integer,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "matches_category_bracket_unique" UNIQUE("category_id","bracket_key")
);
--> statement-breakpoint
CREATE TABLE "players" (
	"id" serial PRIMARY KEY,
	"category_id" text NOT NULL,
	"name" text NOT NULL,
	"department" text,
	"group_name" text NOT NULL,
	"seed_order" integer NOT NULL,
	"roster_no" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "players_category_name_unique" UNIQUE("category_id","name")
);
--> statement-breakpoint
CREATE INDEX "matches_category_idx" ON "matches" ("category_id");--> statement-breakpoint
CREATE INDEX "players_category_idx" ON "players" ("category_id");--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_category_id_categories_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id");--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_player1_id_players_id_fkey" FOREIGN KEY ("player1_id") REFERENCES "players"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_player2_id_players_id_fkey" FOREIGN KEY ("player2_id") REFERENCES "players"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_winner_id_players_id_fkey" FOREIGN KEY ("winner_id") REFERENCES "players"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "players" ADD CONSTRAINT "players_category_id_categories_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id");