import { useState, useEffect } from 'react';
import { Users, Search, Shield, Loader2, Trash2, UserCog } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDepartments } from '../../hooks/useData';
import { GlassCard, PageHeader, EmptyState } from '../../components/ui';
import { Modal, ConfirmDialog } from '../../components/Modal';
import { Profile, UserRole } from '../../types';
import { supabase } from '../../lib/supabase';
import { logAction } from '../../services/auditService';
import { format } from 'date-fns';

const roleLabels: Record<UserRole, string> = {
  employee: 'Employee', analyst: 'Security Analyst', manager: 'Incident Manager', admin: 'Administrator',
};

const roleColors: Record<UserRole, string> = {
  employee: 'bg-blue-500/15 text-blue-400 border border-blue-500/30',
  analyst: 'bg-violet-500/15 text-violet-400 border border-violet-500/30',
  manager: 'bg-amber-500/15 text-amber-400 border border-amber-500/30',
  admin: 'bg-red-500/15 text-red-400 border border-red-500/30',
};

export function UserManagement() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const { departments } = useDepartments();
  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [editUser, setEditUser] = useState<Profile | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<Profile | null>(null);
  const [editRole, setEditRole] = useState<UserRole>('employee');
  const [editDept, setEditDept] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [saving, setSaving] = useState(false);

  const loadUsers = async () => {
    setLoading(true);
    const { data } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
    setUsers((data as Profile[]) ?? []);
    setLoading(false);
  };

  useEffect(() => { loadUsers(); }, []);

  const filtered = users.filter((u) => {
    if (roleFilter !== 'all' && u.role !== roleFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      return u.full_name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
    }
    return true;
  });

  const handleEditSave = async () => {
    if (!editUser || !profile) return;
    setSaving(true);
    const { error } = await supabase.from('profiles').update({
      role: editRole,
      department_id: editDept || null,
      title: editTitle,
      updated_at: new Date().toISOString(),
    }).eq('id', editUser.id);
    if (error) { toast('Failed to update user: ' + error.message, 'error'); setSaving(false); return; }
    await logAction(profile, 'user.update', 'profile', editUser.id, { role: editRole });
    toast('User updated successfully', 'success');
    setSaving(false);
    setEditUser(null);
    loadUsers();
  };

  const handleDelete = async () => {
    if (!deleteConfirm || !profile) return;
    const { error } = await supabase.auth.admin.deleteUser(deleteConfirm.id);
    if (error) {
      toast('Note: User auth deletion requires service role. Profile will be removed.', 'warning');
      await supabase.from('profiles').delete().eq('id', deleteConfirm.id);
    }
    await logAction(profile, 'user.delete', 'profile', deleteConfirm.id, {});
    toast('User removed', 'success');
    setDeleteConfirm(null);
    loadUsers();
  };

  return (
    <div>
      <PageHeader title="User Management" subtitle="Manage user accounts, roles, and departments" />

      <GlassCard className="mb-6 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or email..." className="input-field pl-10" />
          </div>
          <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="select-field w-auto">
            <option value="all">All Roles</option>
            <option value="employee">Employee</option>
            <option value="analyst">Security Analyst</option>
            <option value="manager">Incident Manager</option>
            <option value="admin">Administrator</option>
          </select>
        </div>
      </GlassCard>

      <GlassCard className="overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-blue-500" /></div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={<Users className="h-8 w-8" />} title="No users found" message="No users match your search criteria." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-700/50">
                  <th className="table-header">User</th>
                  <th className="table-header">Role</th>
                  <th className="table-header hidden md:table-cell">Department</th>
                  <th className="table-header hidden md:table-cell">Title</th>
                  <th className="table-header hidden lg:table-cell">Joined</th>
                  <th className="table-header">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => (
                  <tr key={u.id} className="border-b border-slate-700/30 hover:bg-slate-700/20">
                    <td className="table-cell">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-600/20 text-sm font-semibold text-blue-400">
                          {u.full_name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-medium text-slate-200">{u.full_name}</p>
                          <p className="text-xs text-slate-500">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="table-cell"><span className={`badge ${roleColors[u.role]}`}>{roleLabels[u.role]}</span></td>
                    <td className="table-cell hidden md:table-cell text-slate-400">
                      {departments.find((d) => d.id === u.department_id)?.name ?? '—'}
                    </td>
                    <td className="table-cell hidden md:table-cell text-slate-400">{u.title || '—'}</td>
                    <td className="table-cell hidden lg:table-cell text-slate-400 text-xs">{format(new Date(u.created_at), 'MMM d, yyyy')}</td>
                    <td className="table-cell">
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => { setEditUser(u); setEditRole(u.role); setEditDept(u.department_id ?? ''); setEditTitle(u.title); }}
                          className="btn-ghost"
                        >
                          <UserCog className="h-4 w-4" />
                        </button>
                        {u.id !== profile?.id && (
                          <button onClick={() => setDeleteConfirm(u)} className="btn-ghost text-red-400 hover:text-red-300">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>

      <Modal open={!!editUser} onClose={() => setEditUser(null)} title="Edit User">
        <div className="space-y-4">
          <div>
            <p className="text-sm text-slate-200">{editUser?.full_name}</p>
            <p className="text-xs text-slate-500">{editUser?.email}</p>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-400 mb-1.5 block">Role</label>
            <select value={editRole} onChange={(e) => setEditRole(e.target.value as UserRole)} className="select-field">
              <option value="employee">Employee</option>
              <option value="analyst">Security Analyst</option>
              <option value="manager">Incident Manager</option>
              <option value="admin">Administrator</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-400 mb-1.5 block">Department</label>
            <select value={editDept} onChange={(e) => setEditDept(e.target.value)} className="select-field">
              <option value="">No department</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-400 mb-1.5 block">Job Title</label>
            <input type="text" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className="input-field" />
          </div>
          <div className="flex justify-end gap-3">
            <button onClick={() => setEditUser(null)} className="btn-secondary">Cancel</button>
            <button onClick={handleEditSave} disabled={saving} className="btn-primary">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Shield className="h-4 w-4" />} Save
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteConfirm}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={handleDelete}
        title="Delete User"
        message={`Are you sure you want to remove ${deleteConfirm?.full_name}? This will delete their account and all associated data.`}
        confirmLabel="Delete User"
        danger
      />
    </div>
  );
}
