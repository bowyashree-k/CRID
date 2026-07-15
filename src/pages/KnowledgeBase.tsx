import { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Search, BookOpen, Plus, Tag, Clock, ArrowLeft, Loader2, Trash2, Edit3 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { GlassCard, PageHeader, EmptyState } from '../components/ui';
import { Modal, ConfirmDialog } from '../components/Modal';
import { KnowledgeArticle } from '../types';
import { supabase } from '../lib/supabase';
import { logAction } from '../services/auditService';
import { format } from 'date-fns';

export function KnowledgeBase() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [articles, setArticles] = useState<KnowledgeArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedArticle, setSelectedArticle] = useState<KnowledgeArticle | null>(null);
  const [createModal, setCreateModal] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('General');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState('');
  const [saving, setSaving] = useState(false);

  const canEdit = profile?.role === 'analyst' || profile?.role === 'manager' || profile?.role === 'admin';

  const loadArticles = async () => {
    setLoading(true);
    const { data } = await supabase.from('knowledge_base').select('*').order('created_at', { ascending: false });
    setArticles((data as KnowledgeArticle[]) ?? []);
    setLoading(false);
  };

  useEffect(() => { loadArticles(); }, []);

  const filtered = useMemo(() => {
    if (!search) return articles;
    const q = search.toLowerCase();
    return articles.filter((a) =>
      a.title.toLowerCase().includes(q) ||
      a.content.toLowerCase().includes(q) ||
      a.category.toLowerCase().includes(q) ||
      a.tags.some((t) => t.toLowerCase().includes(q))
    );
  }, [articles, search]);

  const handleSave = async () => {
    if (!profile || !title.trim() || !content.trim()) return;
    setSaving(true);
    const tagArray = tags.split(',').map((t) => t.trim()).filter(Boolean);
    const { error } = await supabase.from('knowledge_base').insert({
      title: title.trim(),
      category: category.trim() || 'General',
      content: content.trim(),
      tags: tagArray,
      author_id: profile.id,
    });
    if (error) { toast('Failed to save article: ' + error.message, 'error'); setSaving(false); return; }
    await logAction(profile, 'kb.create', 'knowledge_base', null, { title });
    toast('Knowledge article published', 'success');
    setTitle(''); setCategory('General'); setContent(''); setTags('');
    setSaving(false);
    setCreateModal(false);
    loadArticles();
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from('knowledge_base').delete().eq('id', id);
    if (error) { toast('Failed to delete article', 'error'); return; }
    if (profile) await logAction(profile, 'kb.delete', 'knowledge_base', id, {});
    toast('Article deleted', 'success');
    setSelectedArticle(null);
    setDeleteConfirm(false);
    loadArticles();
  };

  if (selectedArticle) {
    return (
      <div>
        <button onClick={() => { setSelectedArticle(null); setEditMode(false); }} className="btn-ghost mb-4">
          <ArrowLeft className="h-4 w-4" /> Back to Knowledge Base
        </button>
        <GlassCard className="p-8">
          <div className="flex items-start justify-between mb-4">
            <div>
              <span className="badge bg-blue-500/15 text-blue-400 border border-blue-500/30 mb-2">{selectedArticle.category}</span>
              <h1 className="text-2xl font-bold text-slate-100">{selectedArticle.title}</h1>
              <p className="mt-1 text-xs text-slate-500">Published on {format(new Date(selectedArticle.created_at), 'MMM d, yyyy')}</p>
            </div>
            {canEdit && (
              <div className="flex gap-2">
                <button onClick={() => setEditMode(!editMode)} className="btn-ghost"><Edit3 className="h-4 w-4" /> Edit</button>
                <button onClick={() => setDeleteConfirm(true)} className="btn-ghost text-red-400 hover:text-red-300"><Trash2 className="h-4 w-4" /></button>
              </div>
            )}
          </div>
          {selectedArticle.tags.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-6">
              {selectedArticle.tags.map((tag) => (
                <span key={tag} className="badge bg-slate-700/40 text-slate-400"><Tag className="h-3 w-3" /> {tag}</span>
              ))}
            </div>
          )}
          <div className="prose prose-invert max-w-none">
            <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">{selectedArticle.content}</p>
          </div>
        </GlassCard>
        <ConfirmDialog
          open={deleteConfirm}
          onClose={() => setDeleteConfirm(false)}
          onConfirm={() => handleDelete(selectedArticle.id)}
          title="Delete Article"
          message="Are you sure you want to delete this knowledge base article? This action cannot be undone."
          confirmLabel="Delete"
          danger
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Knowledge Base"
        subtitle="Security insights, lessons learned, and best practices"
        action={canEdit ? <button onClick={() => setCreateModal(true)} className="btn-primary"><Plus className="h-4 w-4" /> New Article</button> : undefined}
      />

      <div className="relative mb-6">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search articles by title, content, or tags..."
          className="input-field pl-10"
        />
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-blue-500" /></div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-8 w-8" />}
          title="No articles found"
          message={canEdit ? "Start building your organization's security knowledge base." : "Check back later for security articles and insights."}
          action={canEdit ? <button onClick={() => setCreateModal(true)} className="btn-primary"><Plus className="h-4 w-4" /> New Article</button> : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((article) => (
            <motion.div
              key={article.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              onClick={() => setSelectedArticle(article)}
              className="cursor-pointer"
            >
              <GlassCard hover className="p-5 h-full">
                <span className="badge bg-blue-500/15 text-blue-400 border border-blue-500/30 mb-3">{article.category}</span>
                <h3 className="text-sm font-semibold text-slate-200 mb-2 line-clamp-2">{article.title}</h3>
                <p className="text-xs text-slate-400 line-clamp-3 mb-3">{article.content}</p>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Clock className="h-3 w-3" />
                  {format(new Date(article.created_at), 'MMM d, yyyy')}
                </div>
                {article.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-3">
                    {article.tags.slice(0, 3).map((tag) => (
                      <span key={tag} className="text-xs text-slate-500">#{tag}</span>
                    ))}
                  </div>
                )}
              </GlassCard>
            </motion.div>
          ))}
        </div>
      )}

      <Modal open={createModal} onClose={() => setCreateModal(false)} title="New Knowledge Article" size="lg">
        <div className="space-y-4">
          <div>
            <label className="text-xs font-medium text-slate-400 mb-1.5 block">Title</label>
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="input-field" placeholder="e.g., How to Identify Phishing Emails" />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-400 mb-1.5 block">Category</label>
            <input type="text" value={category} onChange={(e) => setCategory(e.target.value)} className="input-field" placeholder="e.g., Phishing, Malware, Best Practices" />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-400 mb-1.5 block">Content</label>
            <textarea value={content} onChange={(e) => setContent(e.target.value)} className="input-field min-h-[200px] resize-y" placeholder="Write the article content..." />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-400 mb-1.5 block">Tags (comma-separated)</label>
            <input type="text" value={tags} onChange={(e) => setTags(e.target.value)} className="input-field" placeholder="phishing, email-security, awareness" />
          </div>
          <div className="flex justify-end gap-3">
            <button onClick={() => setCreateModal(false)} className="btn-secondary">Cancel</button>
            <button onClick={handleSave} disabled={saving || !title.trim() || !content.trim()} className="btn-primary">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Publish
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
