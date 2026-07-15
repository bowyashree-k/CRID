import { supabase } from '../lib/supabase';
import { Profile } from '../types';

export async function logAction(
  user: Profile | null,
  action: string,
  entityType: string,
  entityId: string | null,
  details: Record<string, unknown> = {}
): Promise<void> {
  if (!user) return;
  try {
    await supabase.from('audit_logs').insert({
      user_id: user.id,
      user_name: user.full_name,
      action,
      entity_type: entityType,
      entity_id: entityId,
      details,
    });
  } catch (e) {
    console.error('Audit log failed:', e);
  }
}

export async function createNotification(
  userId: string,
  title: string,
  message: string,
  type: 'info' | 'warning' | 'success' | 'error' = 'info',
  incidentId: string | null = null
): Promise<void> {
  try {
    await supabase.from('notifications').insert({
      user_id: userId,
      title,
      message,
      type,
      incident_id: incidentId,
    });
  } catch (e) {
    console.error('Notification creation failed:', e);
  }
}
