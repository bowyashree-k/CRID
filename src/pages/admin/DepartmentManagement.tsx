import { useState, useEffect } from 'react';
import { Building2, Plus, Trash2, Edit3, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { GlassCard, PageHeader, EmptyState } from '../../components/ui';
import { Modal, ConfirmDialog } from '../../components/Modal';
import { supabase } from '../../lib/supabase';
import { logAction } from '../../services/auditService';

export function DepartmentManagement() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [departments, setDepartments] = useState<{ id: string; name: string; description: string; created_at: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [createModal, setCreateModal] = useState(false);
  const [editDept, setEditDept] = useState<{ id: string; name: string; description: string } | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from('departments').select('*').order('name');
    setDepartments(data ?? []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async () => {
    if (!profile || !name.trim()) return;
    setSaving(true);
    const { error } = await supabase.from('departments').insert({ name: name.trim(), description: description.trim() });
    if (error) { toast('Failed: ' + error.message, 'error'); setSaving(false); return; }
    await logAction(profile, 'department.create', 'department', null, { name });
    toast('Department created', 'success');
    setName(''); setDescription(''); setSaving(false); setCreateModal(false); load();
  };

  const handleEdit = async () => {
    if (!profile || !editDept) return;
    setSaving(true);
    const { error } = await supabase.from('departments').update({ name: editDept.name, description: editDept.description }).eq('id', editDept.id);
    if (error) { toast('Failed: ' + error.message, 'error'); setSaving(false); return; }
    await logAction(profile, 'department.update', 'department', editDept.id, {});
    toast('Department updated', 'success');
    setSaving(false); setEditDept(null); load();
  };

  const handleDelete = async () => {
    if (!profile || !deleteConfirm) return;
    const { error } = await supabase.from('departments').delete().eq('id', deleteConfirm);
    if (error) { toast('Failed: ' + error.message, 'error'); return; }
    await logAction(profile, 'department.delete', 'department', deleteConfirm, {});
    toast('Department deleted', 'success');
    setDeleteConfirm(null); load();
  };

  return (
    <div>
      <PageHeader title="Departments" subtitle="Manage organizational departments" action={
        <button onClick={() => setCreateModal(true)} className="btn-primary"><Plus className="h-4 w-4" /> Add Department</button>
      } />

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-blue-500" /></div>
      ) : departments.length === 0 ? (
        <GlassCard><EmptyState icon={<Building2 className="h-8 w-8" />} title="No departments" message="Create your first department." action={<button onClick={() => setCreateModal(true)} className="btn-primary"><Plus className="h-4 w-4" /> Add Department</button>} /></GlassCard>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {departments.map((d) => (
            <GlassCard key={d.id} className="p-5">
              <div className="flex items-start justify-between">
                <div className="rounded-lg bg-blue-500/10 p-2.5"><Building2 className="h-5 w-5 text-blue-400" /></div>
                <div className="flex gap-1">
                  <button onClick={() => setEditDept({ id: d.id, name: d.name, description: d.description })} className="btn-ghost"><Edit3 className="h-4 w-4" /></button>
                  <button onClick={() => setDeleteConfirm(d.id)} className="btn-ghost text-red-400 hover:text-red-300"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
              <h3 className="mt-3 text-sm font-semibold text-slate-200">{d.name}</h3>
              <p className="text-xs text-slate-500 mt-1">{d.description || 'No description'}</p>
            </GlassCard>
          ))}
        </div>
      )}

      <Modal open={createModal} onClose={() => setCreateModal(false)} title="Add Department">
        <div className="space-y-4">
          <div>
            <label className="text-xs font-medium text-slate-400 mb-1.5 block">Name</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="input-field" placeholder="e.g., Research & Development" />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-400 mb-1.5 block">Description</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} className="input-field min-h-[80px] resize-y" />
          </div>
          <div className="flex justify-end gap-3">
            <button onClick={() => setCreateModal(false)} className="btn-secondary">Cancel</button>
            <button onClick={handleCreate} disabled={saving || !name.trim()} className="btn-primary">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Create</button>
          </div>
        </div>
      </Modal>

      <Modal open={!!editDept} onClose={() => setEditDept(null)} title="Edit Department">
        <div className="space-y-4">
          <div>
            <label className="text-xs font-medium text-slate-400 mb-1.5 block">Name</label>
            <input type="text" value={editDept?.name ?? ''} onChange={(e) => setEditDept({ ...(editDept!), name: e.target.value })} className="input-field" />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-400 mb-1.5 block">Description</label>
            <textarea value={editDept?.description ?? ''} onChange={(e) => setEditDept({ ...(editDept!), description: e.target.value })} className="input-field min-h-[80px] resize-y" />
          </div>
          <div className="flex justify-end gap-3">
            <button onClick={() => setEditDept(null)} className="btn-secondary">Cancel</button>
            <button onClick={handleEdit} disabled={saving} className="btn-primary">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Edit3 className="h-4 w-4" />} Save</button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog open={!!deleteConfirm} onClose={() => setDeleteConfirm(null)} onConfirm={handleDelete} title="Delete Department" message="Are you sure you want to delete this department? Users in this department will be unassigned." confirmLabel="Delete" danger />
    </div>
  );
}
