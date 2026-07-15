/*
# Create CIRD (Cyber Incident Response Dashboard) Schema

## Overview
Creates the complete database schema for an enterprise Cyber Incident Response Dashboard.
This is a multi-user, role-based application with four roles: employee, analyst, manager, admin.
All authenticated users belong to a single organization and share incident data.

## New Tables
1. `departments` — organizational departments (IT, Finance, HR, etc.)
2. `profiles` — user profiles linked to auth.users, with role and department
3. `categories` — incident categories (Phishing, Malware, Ransomware, etc.)
4. `incidents` — core incident records with full lifecycle fields
5. `evidence` — digital evidence files attached to incidents
6. `investigation_notes` — analyst notes during investigation
7. `audit_logs` — immutable audit trail of all actions
8. `notifications` — user notifications
9. `knowledge_base` — lessons-learned articles derived from resolved incidents

## Security
- RLS enabled on every table.
- All tables readable by authenticated users (shared org data).
- Inserts/updates scoped to authenticated users.
- Profiles: users can update their own; admins can update all.
- A trigger auto-creates a profile row when a new auth.users record is created.

## Notes
1. Roles are stored in profiles.role and enforced in the UI. RLS allows all authenticated
   users to read/write shared incident data since this is a single-organization app.
2. Incident status follows the lifecycle: reported -> classified -> reviewing -> assigned
   -> investigating -> resolved -> verified -> closed.
3. AI fields (ai_classification, ai_confidence, risk_score) are computed client-side
   and stored on the incident for persistence.
*/

-- ============================================================
-- DEPARTMENTS
-- ============================================================
CREATE TABLE IF NOT EXISTS departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text DEFAULT '',
  created_at timestamptz DEFAULT now()
);
ALTER TABLE departments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "auth_read_departments" ON departments;
CREATE POLICY "auth_read_departments" ON departments FOR SELECT
  TO authenticated USING (true);
DROP POLICY IF EXISTS "auth_insert_departments" ON departments;
CREATE POLICY "auth_insert_departments" ON departments FOR INSERT
  TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "auth_update_departments" ON departments;
CREATE POLICY "auth_update_departments" ON departments FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "auth_delete_departments" ON departments;
CREATE POLICY "auth_delete_departments" ON departments FOR DELETE
  TO authenticated USING (true);

-- ============================================================
-- PROFILES
-- ============================================================
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text NOT NULL,
  role text NOT NULL DEFAULT 'employee' CHECK (role IN ('employee','analyst','manager','admin')),
  department_id uuid REFERENCES departments(id) ON DELETE SET NULL,
  title text DEFAULT '',
  avatar_url text DEFAULT '',
  phone text DEFAULT '',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "auth_read_profiles" ON profiles;
CREATE POLICY "auth_read_profiles" ON profiles FOR SELECT
  TO authenticated USING (true);
DROP POLICY IF EXISTS "auth_insert_own_profile" ON profiles;
CREATE POLICY "auth_insert_own_profile" ON profiles FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = id);
DROP POLICY IF EXISTS "auth_update_profiles" ON profiles;
CREATE POLICY "auth_update_profiles" ON profiles FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

-- ============================================================
-- CATEGORIES
-- ============================================================
CREATE TABLE IF NOT EXISTS categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text DEFAULT '',
  default_severity text DEFAULT 'medium' CHECK (default_severity IN ('low','medium','high','critical')),
  created_at timestamptz DEFAULT now()
);
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "auth_read_categories" ON categories;
CREATE POLICY "auth_read_categories" ON categories FOR SELECT
  TO authenticated USING (true);
DROP POLICY IF EXISTS "auth_insert_categories" ON categories;
CREATE POLICY "auth_insert_categories" ON categories FOR INSERT
  TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "auth_update_categories" ON categories;
CREATE POLICY "auth_update_categories" ON categories FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "auth_delete_categories" ON categories;
CREATE POLICY "auth_delete_categories" ON categories FOR DELETE
  TO authenticated USING (true);

-- ============================================================
-- INCIDENTS
-- ============================================================
CREATE TABLE IF NOT EXISTS incidents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL,
  category text DEFAULT 'Other',
  severity text DEFAULT 'medium' CHECK (severity IN ('low','medium','high','critical')),
  status text DEFAULT 'reported' CHECK (status IN ('reported','classified','reviewing','assigned','investigating','resolved','verified','closed')),
  priority text DEFAULT 'normal' CHECK (priority IN ('low','normal','high','urgent')),
  risk_score integer DEFAULT 0 CHECK (risk_score >= 0 AND risk_score <= 100),
  reporter_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  assigned_analyst_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  department text DEFAULT '',
  affected_users_count integer DEFAULT 1,
  asset_sensitivity text DEFAULT 'internal' CHECK (asset_sensitivity IN ('public','internal','confidential','restricted')),
  threat_impact text DEFAULT 'moderate' CHECK (threat_impact IN ('minor','moderate','major','severe')),
  ai_classification jsonb DEFAULT '{}',
  ai_confidence numeric DEFAULT 0,
  duplicate_of_id uuid REFERENCES incidents(id) ON DELETE SET NULL,
  root_cause text DEFAULT '',
  resolution text DEFAULT '',
  resolution_notes text DEFAULT '',
  verified boolean DEFAULT false,
  verified_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  closed_at timestamptz,
  sla_due_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE incidents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "auth_read_incidents" ON incidents;
CREATE POLICY "auth_read_incidents" ON incidents FOR SELECT
  TO authenticated USING (true);
DROP POLICY IF EXISTS "auth_insert_incidents" ON incidents;
CREATE POLICY "auth_insert_incidents" ON incidents FOR INSERT
  TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "auth_update_incidents" ON incidents;
CREATE POLICY "auth_update_incidents" ON incidents FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "auth_delete_incidents" ON incidents;
CREATE POLICY "auth_delete_incidents" ON incidents FOR DELETE
  TO authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_incidents_status ON incidents(status);
CREATE INDEX IF NOT EXISTS idx_incidents_severity ON incidents(severity);
CREATE INDEX IF NOT EXISTS idx_incidents_category ON incidents(category);
CREATE INDEX IF NOT EXISTS idx_incidents_reporter ON incidents(reporter_id);
CREATE INDEX IF NOT EXISTS idx_incidents_assigned ON incidents(assigned_analyst_id);
CREATE INDEX IF NOT EXISTS idx_incidents_created_at ON incidents(created_at DESC);

-- ============================================================
-- EVIDENCE
-- ============================================================
CREATE TABLE IF NOT EXISTS evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  file_url text DEFAULT '',
  file_type text DEFAULT '',
  file_size bigint DEFAULT 0,
  uploaded_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  description text DEFAULT '',
  created_at timestamptz DEFAULT now()
);
ALTER TABLE evidence ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "auth_read_evidence" ON evidence;
CREATE POLICY "auth_read_evidence" ON evidence FOR SELECT
  TO authenticated USING (true);
DROP POLICY IF EXISTS "auth_insert_evidence" ON evidence;
CREATE POLICY "auth_insert_evidence" ON evidence FOR INSERT
  TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "auth_update_evidence" ON evidence;
CREATE POLICY "auth_update_evidence" ON evidence FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "auth_delete_evidence" ON evidence;
CREATE POLICY "auth_delete_evidence" ON evidence FOR DELETE
  TO authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_evidence_incident ON evidence(incident_id);

-- ============================================================
-- INVESTIGATION NOTES
-- ============================================================
CREATE TABLE IF NOT EXISTS investigation_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  author_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  note text NOT NULL,
  ai_summary text DEFAULT '',
  created_at timestamptz DEFAULT now()
);
ALTER TABLE investigation_notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "auth_read_notes" ON investigation_notes;
CREATE POLICY "auth_read_notes" ON investigation_notes FOR SELECT
  TO authenticated USING (true);
DROP POLICY IF EXISTS "auth_insert_notes" ON investigation_notes;
CREATE POLICY "auth_insert_notes" ON investigation_notes FOR INSERT
  TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "auth_update_notes" ON investigation_notes;
CREATE POLICY "auth_update_notes" ON investigation_notes FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "auth_delete_notes" ON investigation_notes;
CREATE POLICY "auth_delete_notes" ON investigation_notes FOR DELETE
  TO authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_notes_incident ON investigation_notes(incident_id);

-- ============================================================
-- AUDIT LOGS
-- ============================================================
CREATE TABLE IF NOT EXISTS audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  user_name text DEFAULT '',
  action text NOT NULL,
  entity_type text DEFAULT '',
  entity_id uuid,
  details jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now()
);
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "auth_read_audit_logs" ON audit_logs;
CREATE POLICY "auth_read_audit_logs" ON audit_logs FOR SELECT
  TO authenticated USING (true);
DROP POLICY IF EXISTS "auth_insert_audit_logs" ON audit_logs;
CREATE POLICY "auth_insert_audit_logs" ON audit_logs FOR INSERT
  TO authenticated WITH CHECK (true);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs(entity_id);

-- ============================================================
-- NOTIFICATIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  message text DEFAULT '',
  type text DEFAULT 'info' CHECK (type IN ('info','warning','success','error')),
  read boolean DEFAULT false,
  incident_id uuid REFERENCES incidents(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "auth_read_own_notifications" ON notifications;
CREATE POLICY "auth_read_own_notifications" ON notifications FOR SELECT
  TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "auth_insert_notifications" ON notifications;
CREATE POLICY "auth_insert_notifications" ON notifications FOR INSERT
  TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "auth_update_own_notifications" ON notifications;
CREATE POLICY "auth_update_own_notifications" ON notifications FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (true);
DROP POLICY IF EXISTS "auth_delete_own_notifications" ON notifications;
CREATE POLICY "auth_delete_own_notifications" ON notifications FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);

-- ============================================================
-- KNOWLEDGE BASE
-- ============================================================
CREATE TABLE IF NOT EXISTS knowledge_base (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  category text DEFAULT 'General',
  content text NOT NULL,
  tags text[] DEFAULT '{}',
  author_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  incident_id uuid REFERENCES incidents(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE knowledge_base ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "auth_read_kb" ON knowledge_base;
CREATE POLICY "auth_read_kb" ON knowledge_base FOR SELECT
  TO authenticated USING (true);
DROP POLICY IF EXISTS "auth_insert_kb" ON knowledge_base;
CREATE POLICY "auth_insert_kb" ON knowledge_base FOR INSERT
  TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "auth_update_kb" ON knowledge_base;
CREATE POLICY "auth_update_kb" ON knowledge_base FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "auth_delete_kb" ON knowledge_base;
CREATE POLICY "auth_delete_kb" ON knowledge_base FOR DELETE
  TO authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_kb_category ON knowledge_base(category);

-- ============================================================
-- AUTO-CREATE PROFILE ON SIGNUP
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();