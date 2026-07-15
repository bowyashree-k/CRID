import { useState } from 'react';
import { User, Mail, Building2, Phone, Shield, Save, Loader2, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDepartments } from '../hooks/useData';
import { GlassCard, PageHeader } from '../components/ui';
import { supabase } from '../lib/supabase';
import { logAction } from '../services/auditService';

const roleLabels: Record<string, string> = {
  employee: 'Employee',
  analyst: 'Security Analyst',
  manager: 'Incident Manager',
  admin: 'Administrator',
};

export function Settings() {
  const { profile, refreshProfile } = useAuth();
  const { toast } = useToast();
  const { departments } = useDepartments();

  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [title, setTitle] = useState(profile?.title ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [departmentId, setDepartmentId] = useState(profile?.department_id ?? '');
  const [saving, setSaving] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);

  const handleSaveProfile = async () => {
    if (!profile) return;
    setSaving(true);
    const { error } = await supabase.from('profiles').update({
      full_name: fullName,
      title,
      phone,
      department_id: departmentId || null,
      updated_at: new Date().toISOString(),
    }).eq('id', profile.id);
    if (error) { toast('Failed to update profile: ' + error.message, 'error'); setSaving(false); return; }
    await logAction(profile, 'profile.update', 'profile', profile.id, {});
    await refreshProfile();
    toast('Profile updated successfully', 'success');
    setSaving(false);
  };

  const handleChangePassword = async () => {
    if (newPassword !== confirmPassword) { toast('Passwords do not match', 'error'); return; }
    if (newPassword.length < 6) { toast('Password must be at least 6 characters', 'error'); return; }
    setPwdSaving(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) { toast('Failed to change password: ' + error.message, 'error'); setPwdSaving(false); return; }
    toast('Password changed successfully', 'success');
    setNewPassword(''); setConfirmPassword('');
    setPwdSaving(false);
  };

  if (!profile) return null;

  return (
    <div>
      <PageHeader title="Settings" subtitle="Manage your profile and account preferences" />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Profile Info */}
        <div className="lg:col-span-2">
          <GlassCard className="p-6">
            <div className="flex items-center gap-2 mb-6">
              <User className="h-5 w-5 text-blue-400" />
              <h3 className="text-sm font-semibold text-slate-200">Profile Information</h3>
            </div>

            <div className="flex items-center gap-4 mb-6">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600/20 text-2xl font-bold text-blue-400">
                {profile.full_name.charAt(0).toUpperCase()}
              </div>
              <div>
                <p className="text-lg font-semibold text-slate-100">{profile.full_name}</p>
                <p className="text-sm text-slate-400">{profile.email}</p>
                <span className="badge mt-1 bg-blue-500/15 text-blue-400 border border-blue-500/30">{roleLabels[profile.role]}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium text-slate-400 mb-1.5 block">Full Name</label>
                <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className="input-field" />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-400 mb-1.5 block">Email (read-only)</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input type="email" value={profile.email} disabled className="input-field pl-10 opacity-60 cursor-not-allowed" />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-400 mb-1.5 block">Job Title</label>
                <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="input-field" placeholder="e.g., Security Engineer" />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-400 mb-1.5 block">Phone</label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="input-field pl-10" placeholder="+1 555-0100" />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-medium text-slate-400 mb-1.5 block">Department</label>
                <div className="relative">
                  <Building2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} className="select-field pl-10">
                    <option value="">No department</option>
                    {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button onClick={handleSaveProfile} disabled={saving} className="btn-primary">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save Changes
              </button>
            </div>
          </GlassCard>

          {/* Password */}
          <GlassCard className="p-6 mt-6">
            <div className="flex items-center gap-2 mb-6">
              <Lock className="h-5 w-5 text-amber-400" />
              <h3 className="text-sm font-semibold text-slate-200">Change Password</h3>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="text-xs font-medium text-slate-400 mb-1.5 block">New Password</label>
                <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="input-field" />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-400 mb-1.5 block">Confirm Password</label>
                <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="input-field" />
              </div>
              <div className="flex items-end">
                <button onClick={handleChangePassword} disabled={pwdSaving || !newPassword} className="btn-secondary w-full">
                  {pwdSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />} Update Password
                </button>
              </div>
            </div>
          </GlassCard>
        </div>

        {/* Role Info */}
        <div>
          <GlassCard className="p-6">
            <div className="flex items-center gap-2 mb-4">
              <Shield className="h-5 w-5 text-violet-400" />
              <h3 className="text-sm font-semibold text-slate-200">Role & Permissions</h3>
            </div>
            <div className="rounded-lg border border-slate-700/40 bg-slate-800/30 p-4">
              <p className="text-sm font-medium text-slate-200">{roleLabels[profile.role]}</p>
              <p className="text-xs text-slate-500 mt-1">
                {profile.role === 'employee' && 'Report incidents, upload evidence, and track status of your reports.'}
                {profile.role === 'analyst' && 'Investigate assigned incidents, add notes, upload evidence, and resolve incidents.'}
                {profile.role === 'manager' && 'Assign analysts, manage priorities, verify resolutions, and close incidents.'}
                {profile.role === 'admin' && 'Full system access: manage users, departments, categories, and system settings.'}
              </p>
            </div>
            <div className="mt-4 space-y-2">
              <p className="text-xs font-medium text-slate-400">Your permissions:</p>
              {[
                { label: 'Report incidents', roles: ['employee', 'analyst', 'manager', 'admin'] },
                { label: 'View own incidents', roles: ['employee', 'analyst', 'manager', 'admin'] },
                { label: 'View all incidents', roles: ['analyst', 'manager', 'admin'] },
                { label: 'Investigate incidents', roles: ['analyst', 'manager', 'admin'] },
                { label: 'Assign analysts', roles: ['manager', 'admin'] },
                { label: 'Verify & close incidents', roles: ['manager', 'admin'] },
                { label: 'View analytics', roles: ['analyst', 'manager', 'admin'] },
                { label: 'Manage users', roles: ['admin'] },
                { label: 'View audit logs', roles: ['manager', 'admin'] },
              ].map((perm) => {
                const has = perm.roles.includes(profile.role);
                return (
                  <div key={perm.label} className={`flex items-center gap-2 text-xs ${has ? 'text-slate-300' : 'text-slate-600'}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${has ? 'bg-emerald-500' : 'bg-slate-600'}`} />
                    {perm.label}
                  </div>
                );
              })}
            </div>
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
