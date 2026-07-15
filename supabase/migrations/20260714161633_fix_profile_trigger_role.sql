/*
# Fix auto-profile trigger to include role and department from signup metadata

## Changes
- Updated `handle_new_user()` trigger function to read `role` and `department_id`
  from `raw_user_meta_data` so the profile is created with the correct role
  immediately — no race condition with a separate update.
- This ensures that when a user signs up as "manager" or "analyst", their
  profile row has that role from the moment it's created.
*/

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role, department_id)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    COALESCE(NEW.raw_user_meta_data->>'role', 'employee'),
    NULLIF(NEW.raw_user_meta_data->>'department_id', '')
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    full_name = EXCLUDED.full_name,
    role = EXCLUDED.role,
    department_id = EXCLUDED.department_id,
    updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;