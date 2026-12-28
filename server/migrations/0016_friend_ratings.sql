CREATE TABLE "score_events" (
	"account_id" text NOT NULL,
	"week" text NOT NULL,
	"source_key" text NOT NULL,
	"category" text NOT NULL,
	"points" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "score_events_account_id_week_source_key_pk" PRIMARY KEY("account_id","week","source_key"),
	CONSTRAINT "score_category" CHECK ("score_events"."category" in ('lessons', 'practice', 'games'))
);
--> statement-breakpoint
CREATE TABLE "trophy_grants" (
	"account_id" text NOT NULL,
	"week" text NOT NULL,
	"category" text NOT NULL,
	"place" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trophy_grants_account_id_week_category_pk" PRIMARY KEY("account_id","week","category")
);
--> statement-breakpoint
ALTER TABLE "score_events" ADD CONSTRAINT "score_events_account_id_social_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."social_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trophy_grants" ADD CONSTRAINT "trophy_grants_account_id_social_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."social_accounts"("id") ON DELETE cascade ON UPDATE no action;