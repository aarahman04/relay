-- Supabase grants every public table to its API roles by default. Row security
-- already denies them; revoking the grants too keeps these tables off the API.
DO $$ BEGIN
 IF EXISTS (SELECT FROM pg_roles WHERE rolname='anon') THEN
  REVOKE ALL ON relay_profiles,relay_requests,relay_events,relay_comments,relay_files,relay_sessions FROM anon,authenticated;
 END IF;
END $$;
