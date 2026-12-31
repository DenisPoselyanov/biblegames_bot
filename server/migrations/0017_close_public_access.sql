-- Supabase publishes the `public` schema through its Data API as the roles
-- `anon` and `authenticated`. The app never uses that API: the server connects
-- as the owner of the tables, whom row level security does not restrict.
-- Undo per table: ALTER TABLE ... DISABLE ROW LEVEL SECURITY, then GRANT.
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
DO $$
DECLARE t record;
BEGIN
	FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
		EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
	END LOOP;
END $$;
--> statement-breakpoint
-- The roles exist on Supabase only, not in the test database.
DO $$
DECLARE r text;
BEGIN
	FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
		IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
			EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM %I', r);
			EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM %I', r);
			EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %I', r);
			EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM %I', r);
		END IF;
	END LOOP;
END $$;
