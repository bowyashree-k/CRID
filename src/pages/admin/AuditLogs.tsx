import { useState, useEffect, useMemo } from 'react';
import { ScrollText, Search, Loader2 } from 'lucide-react';
import { GlassCard, PageHeader, EmptyState } from '../../components/ui';
import { AuditLog } from '../../types';
import { supabase } from '../../lib/supabase';
import { format } from 'date-fns';

export function AuditLogs() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('all');

  useEffect(() => {
    supabase
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(500)
      .then(({ data }) => {
        setLogs((data as AuditLog[]) ?? []);
        setLoading(false);
      });
  }, []);

  const filtered = logs.filter((l) => {
    if (actionFilter !== 'all' && !l.action.startsWith(actionFilter)) return false;
    if (search) {
      const q = search.toLowerCase();
      return l.action.toLowerCase().includes(q) || l.user_name.toLowerCase().includes(q) || JSON.stringify(l.details).toLowerCase().includes(q);
    }
    return true;
  });

  const actionTypes = useMemo(() => [...new Set(logs.map((l) => l.action.split('.')[0]))].sort(), [logs]);

  return (
    <div>
      <PageHeader title="Audit Logs" subtitle="Immutable record of all actions performed in the system" />

      <GlassCard className="mb-6 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by action, user, or details..." className="input-field pl-10" />
          </div>
          <select value={actionFilter} onChange={(e) => setActionFilter(e.target.value)} className="select-field w-auto">
            <option value="all">All Actions</option>
            {actionTypes.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
      </GlassCard>

      <GlassCard className="overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-blue-500" /></div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={<ScrollText className="h-8 w-8" />} title="No audit logs" message="No activity has been recorded yet." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-700/50">
                  <th className="table-header">Action</th>
                  <th className="table-header">User</th>
                  <th className="table-header hidden md:table-cell">Entity</th>
                  <th className="table-header hidden lg:table-cell">Details</th>
                  <th className="table-header">Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, 100).map((log) => (
                  <tr key={log.id} className="border-b border-slate-700/30 hover:bg-slate-700/20">
                    <td className="table-cell">
                      <span className="font-mono text-xs text-blue-300">{log.action}</span>
                    </td>
                    <td className="table-cell text-slate-300">{log.user_name}</td>
                    <td className="table-cell hidden md:table-cell text-slate-400">{log.entity_type || '—'}</td>
                    <td className="table-cell hidden lg:table-cell">
                      <span className="font-mono text-xs text-slate-500 max-w-xs truncate block">
                        {Object.keys(log.details).length > 0 ? JSON.stringify(log.details) : '—'}
                      </span>
                    </td>
                    <td className="table-cell text-slate-400 text-xs">{format(new Date(log.created_at), 'MMM d, yyyy HH:mm:ss')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>
    </div>
  );
}
