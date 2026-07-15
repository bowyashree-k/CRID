ALTER TABLE public.incidents
  ADD COLUMN IF NOT EXISTS assigned_manager_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS assigned_manager_name text DEFAULT '',
  ADD COLUMN IF NOT EXISTS assigned_analyst_name text DEFAULT '',
  ADD COLUMN IF NOT EXISTS assignment_time timestamptz,
  ADD COLUMN IF NOT EXISTS assignment_notes text DEFAULT '',
  ADD COLUMN IF NOT EXISTS deadline timestamptz,
  ADD COLUMN IF NOT EXISTS verification_status text DEFAULT 'pending' CHECK (verification_status IN ('pending','approved','rejected','none')),
  ADD COLUMN IF NOT EXISTS approval_date timestamptz,
  ADD COLUMN IF NOT EXISTS reopened_at timestamptz,
  ADD COLUMN IF NOT EXISTS investigation_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS submitted_at timestamptz,
  ADD COLUMN IF NOT EXISTS resolution_submitted_at timestamptz,
  ADD COLUMN IF NOT EXISTS investigation_checklist jsonb DEFAULT '[]'::jsonb;

ALTER TABLE public.incidents DROP CONSTRAINT IF EXISTS incidents_status_check;
ALTER TABLE public.incidents
  ADD CONSTRAINT incidents_status_check
  CHECK (status IN ('reported','classified','reviewing','assigned','investigating','pending_verification','resolved','verified','closed','reopened'));

CREATE TABLE IF NOT EXISTS public.incident_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  author_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  author_name text DEFAULT '',
  role text DEFAULT 'analyst',
  message text NOT NULL,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE public.incident_comments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "auth_read_incident_comments" ON public.incident_comments;
CREATE POLICY "auth_read_incident_comments" ON public.incident_comments FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "auth_insert_incident_comments" ON public.incident_comments;
CREATE POLICY "auth_insert_incident_comments" ON public.incident_comments FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "auth_update_incident_comments" ON public.incident_comments;
CREATE POLICY "auth_update_incident_comments" ON public.incident_comments FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "auth_delete_incident_comments" ON public.incident_comments;
CREATE POLICY "auth_delete_incident_comments" ON public.incident_comments FOR DELETE TO authenticated USING (true);

CREATE TABLE IF NOT EXISTS public.incident_timeline_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  title text NOT NULL,
  message text DEFAULT '',
  created_at timestamptz DEFAULT now()
);
ALTER TABLE public.incident_timeline_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "auth_read_timeline_events" ON public.incident_timeline_events;
CREATE POLICY "auth_read_timeline_events" ON public.incident_timeline_events FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "auth_insert_timeline_events" ON public.incident_timeline_events;
CREATE POLICY "auth_insert_timeline_events" ON public.incident_timeline_events FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "auth_update_timeline_events" ON public.incident_timeline_events;
CREATE POLICY "auth_update_timeline_events" ON public.incident_timeline_events FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "auth_delete_timeline_events" ON public.incident_timeline_events;
CREATE POLICY "auth_delete_timeline_events" ON public.incident_timeline_events FOR DELETE TO authenticated USING (true);
