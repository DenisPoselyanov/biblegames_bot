CREATE TABLE "social_accounts" (
	"id" text PRIMARY KEY NOT NULL,
	"owner" text NOT NULL,
	"settings" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "social_edges" (
	"pair_key" text PRIMARY KEY NOT NULL,
	"from_id" text NOT NULL,
	"to_id" text NOT NULL,
	"status" text NOT NULL,
	"invite" jsonb,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "social_distinct" CHECK ("social_edges"."from_id" <> "social_edges"."to_id"),
	CONSTRAINT "social_status" CHECK ("social_edges"."status" in ('pending', 'friends', 'blocked'))
);
--> statement-breakpoint
ALTER TABLE "social_edges" ADD CONSTRAINT "social_edges_from_id_social_accounts_id_fk" FOREIGN KEY ("from_id") REFERENCES "public"."social_accounts"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "social_edges" ADD CONSTRAINT "social_edges_to_id_social_accounts_id_fk" FOREIGN KEY ("to_id") REFERENCES "public"."social_accounts"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "uq_social_owner" ON "social_accounts" USING btree ("owner");
--> statement-breakpoint
CREATE INDEX "idx_social_from" ON "social_edges" USING btree ("from_id");
--> statement-breakpoint
CREATE INDEX "idx_social_to" ON "social_edges" USING btree ("to_id");
