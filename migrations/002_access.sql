BEGIN;
DO $$ BEGIN
 IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname='relay_member') THEN CREATE ROLE relay_member NOLOGIN NOBYPASSRLS; END IF;
END $$;
GRANT relay_member TO CURRENT_USER;
GRANT USAGE ON SCHEMA public TO relay_member;
GRANT SELECT ON relay_profiles,relay_requests,relay_events,relay_comments,relay_files TO relay_member;
GRANT INSERT ON relay_requests,relay_events,relay_comments,relay_files TO relay_member;
GRANT UPDATE (status,version,title,description,details,updated,reviewed,submitted) ON relay_requests TO relay_member;
GRANT UPDATE (name,content) ON relay_files TO relay_member;
DROP POLICY IF EXISTS directory ON relay_profiles;
CREATE POLICY directory ON relay_profiles FOR SELECT TO relay_member USING(true);
DROP POLICY IF EXISTS relay_read ON relay_requests;
CREATE POLICY relay_read ON relay_requests FOR SELECT TO relay_member USING (
 "createdBy"=current_setting('relay.person',true) OR
 (status!='Draft' AND (status!='Cancelled' OR submitted IS NOT NULL) AND EXISTS(SELECT FROM relay_profiles WHERE id=current_setting('relay.person',true) AND role='Reviewer')));
DROP POLICY IF EXISTS drafts ON relay_requests;
CREATE POLICY drafts ON relay_requests FOR INSERT TO relay_member WITH CHECK ("createdBy"=current_setting('relay.person',true) AND status='Draft' AND EXISTS(SELECT FROM relay_profiles WHERE id=current_setting('relay.person',true) AND role='Creator'));
DROP POLICY IF EXISTS decisions ON relay_requests;
CREATE POLICY decisions ON relay_requests FOR UPDATE TO relay_member USING ("createdBy"=current_setting('relay.person',true) OR EXISTS(SELECT FROM relay_profiles WHERE id=current_setting('relay.person',true) AND role='Reviewer')) WITH CHECK ("createdBy"=current_setting('relay.person',true) OR status in ('Approved','Rejected','Submitted'));
DROP POLICY IF EXISTS history ON relay_events;
CREATE POLICY history ON relay_events FOR SELECT TO relay_member USING (EXISTS(SELECT FROM relay_requests r WHERE r.id=request));
DROP POLICY IF EXISTS append ON relay_events;
CREATE POLICY append ON relay_events FOR INSERT TO relay_member WITH CHECK (actor=current_setting('relay.person',true) AND EXISTS(SELECT FROM relay_requests r WHERE r.id=request));
DROP POLICY IF EXISTS notes ON relay_comments;
CREATE POLICY notes ON relay_comments FOR SELECT TO relay_member USING (EXISTS(SELECT FROM relay_events WHERE id=event));
DROP POLICY IF EXISTS write_note ON relay_comments;
CREATE POLICY write_note ON relay_comments FOR INSERT TO relay_member WITH CHECK (EXISTS(SELECT FROM relay_events WHERE id=event AND actor=current_setting('relay.person',true)));
DROP POLICY IF EXISTS download ON relay_files;
CREATE POLICY download ON relay_files FOR SELECT TO relay_member USING (EXISTS(SELECT FROM relay_requests r WHERE r.id=request));
DROP POLICY IF EXISTS upload ON relay_files;
CREATE POLICY upload ON relay_files FOR ALL TO relay_member USING (EXISTS(SELECT FROM relay_requests r WHERE r.id=request AND status='Draft' AND "createdBy"=current_setting('relay.person',true)));
COMMIT;
