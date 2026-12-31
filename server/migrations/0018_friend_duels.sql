CREATE TABLE "duels" (
	"id" text PRIMARY KEY NOT NULL,
	"from_id" text NOT NULL,
	"to_id" text NOT NULL,
	"theme_id" text,
	"questions" jsonb NOT NULL,
	"from_answers" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"to_answers" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"expires_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"from_score" integer,
	"to_score" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "duel_distinct" CHECK ("duels"."from_id" <> "duels"."to_id")
);
--> statement-breakpoint
ALTER TABLE "duels" ADD CONSTRAINT "duels_from_id_social_accounts_id_fk" FOREIGN KEY ("from_id") REFERENCES "public"."social_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "duels" ADD CONSTRAINT "duels_to_id_social_accounts_id_fk" FOREIGN KEY ("to_id") REFERENCES "public"."social_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_duels_from" ON "duels" USING btree ("from_id","created_at");--> statement-breakpoint
CREATE INDEX "idx_duels_to" ON "duels" USING btree ("to_id","created_at");
--> statement-breakpoint
-- As in 0017: the Data API roles never read this table.
ALTER TABLE "duels" ENABLE ROW LEVEL SECURITY;
