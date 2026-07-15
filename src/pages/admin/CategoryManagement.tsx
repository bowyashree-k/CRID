import { useState, useEffect } from 'react';
import { Tags, Plus, Trash2, Edit3, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { GlassCard, PageHeader, EmptyState } from '../../components/ui';
import { Modal, ConfirmDialog } from '../../components/Modal';
import { supabase } from '../../lib/supabase';
import { logAction } from '../../services/auditService';
import { IncidentSeverity } from '../../types';

const severityLabels: Record<string, string> = { low: 'Low', medium: 'Medium', high: 'High', critical: 'Critical' };
const severityColors: Record<string, string> = {
  low: 'bg-blue-500/15 text-blue-400 border border-blue-500/30',
  medium: 'bg-amber-500/15 text-amber-400 border border-amber-500/30',
  high: 'bg-orange-500/15 text-orange-400 border border-orange-500/30',
  critical: 'bg-red-500/15 text-red-400 border border-red-500/30',
};

export function CategoryManagement() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [categories, setCategories] = useState<{ id: string; name: string; description: string; default_severity: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [createModal, setCreateModal] = useState(false);
  const [editCat, setEditCat] = useState<{ id: string; name: string; description: string; default_severity: string } | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState<IncidentSeverity>('medium');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from('categories').select('*').order('name');
    setCategories(data ?? []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async () => {
    if (!profile || !name.trim()) return;
    setSaving(true);
    const { error } = await supabase.from('categories').insert({ name: name.trim(), description: description.trim(), default_severity: severity });
    if (error) { toast('Failed: ' + error.message, 'error'); setSaving(false); return; }
    await logAction(profile, 'category.create', 'category', null, { name });
    toast('Category created', 'success');
    setName(''); setDescription(''); setSeverity('medium'); setSaving(false); setCreateModal(false); load();
  };

  const handleEdit = async () => {
    if (!profile || !editCat) return;
    setSaving(true);
    const { error } = await supabase.from('categories').update({ name: editCat.name, description: editCat.description, default_severity: editCat.default_severity }).eq('id', editCat.id);
    if (error) { toast('Failed: ' + error.message, 'error'); setSaving(false); return; }
    await logAction(profile, 'category.update', 'category', editCat.id, {});
    toast('Category updated', 'success');
    setSaving(false); setEditCat(null); load();
  };

  const handleDelete = async () => {
    if (!profile || !deleteConfirm) return;
    const { error } = await supabase.from('categories').delete().eq('id', deleteConfirm);
    if (error) { toast('Failed: ' + error.message, 'error'); return; }
    await logAction(profile, 'category.delete', 'category', deleteConfirm, {});
    toast('Category deleted', 'success');
    setDeleteConfirm(null); load();
  };

  return (
    <div>
      <PageHeader title="Categories" subtitle="Manage incident categories and default severity" action={
        <button onClick={() => setCreateModal(true)} className="btn-primary"><Plus className="h-4 w-4" /> Add Category</button>
      } />

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-blue-500" /></div>
      ) : categories.length === 0 ? (
        <GlassCard><EmptyState icon={<Tags className="h-8 w-8" />} title="No categories" message="Create your first incident category." /></GlassCard>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {categories.map((c) => (
            <GlassCard key={c.id} className="p-5">
              <div className="flex items-start justify-between">
                <div className="rounded-lg bg-violet-500/10 p-2.5"><Tags className="h-5 w-5 text-violet-400" /></div>
                <div className="flex gap-1">
                  <button onClick={() => setEditCat({ ...c })} className="btn-ghost"><Edit3 className="h-4 w-4" /></button>
                  <button onClick={() => setDeleteConfirm(c.id)} className="btn-ghost text-red-400 hover:text-red-300"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
              <h3 className="mt-3 text-sm font-semibold text-slate-200">{c.name}</h3>
              <p className="text-xs text-slate-500 mt-1">{c.description || 'No description'}</p>
              <span className={`badge mt-3 ${severityColors[c.default_severity] ?? severityColors.medium}`}>
                Default: {severityLabels[c.default_severity] ?? 'Medium'}
              </span>
            </GlassCard>
          ))}
        </div>
      )}

      <Modal open={createModal} onClose={() => setCreateModal(false)} title="Add Category">
        <div className="space-y-4">
          <div>
            <label className="text-xs font-medium text-slate-400 mb-1.5 block">Name</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="input-field" placeholder="e.g., Zero-Day Exploit" />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-400 mb-1.5 block">Description</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} className="input-field min-h-[80px] resize-y" />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-400 mb-1.5 block">Default Severity</label>
            <select value={severity} onChange={(e) => setSeverity(e.target.value as IncidentSeverity)} className="select-field">
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </div>
          <div className="flex justify-end gap-3">
            <button onClick={() => setCreateModal(false)} className="btn-secondary">Cancel</button>
            <button onClick={handleCreate} disabled={saving || !name.trim()} className="btn-primary">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Create</button>
          </div>
        </div>
      </Modal>

      <Modal open={!!editCat} onClose={() => setEditCat(null)} title="Edit Category">
        <div className="space-y-4">
          <div>
            <label className="text-xs font-medium text-slate-400 mb-1.5 block">Name</label>
            <input type="text" value={editCat?.name ?? ''} onChange={(e) => setEditCat({ ...(editCat!), name: e.target.value })} className="input-field" />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-400 mb-1.5 block">Description</label>
            <textarea value={editCat?.description ?? ''} onChange={(e) => setEditCat({ ...(editCat!), description: e.target.value })} className="input-field min-h-[80px] resize-y" />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-400 mb-1.5 block">Default Severity</label>
            <select value={editCat?.default_severity ?? 'medium'} onChange={(e) => setEditCat({ ...(editCat!), default_severity: e.target.value })} className="select-field">
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </div>
          <div className="flex justify-end gap-3">
            <button onClick={() => setEditCat(null)} className="btn-secondary">Cancel</button>
            <button onClick={handleEdit} disabled={saving} className="btn-primary">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Edit3 className="h-4 w-4" />} Save</button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog open={!!deleteConfirm} onClose={() => setDeleteConfirm(null)} onConfirm={handleDelete} title="Delete Category" message="Are you sure you want to delete this category?" confirmLabel="Delete" danger />
    </div>
  );
}
