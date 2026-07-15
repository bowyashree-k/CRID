import { useState, useMemo, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search, FilePlus, ChevronLeft, ChevronRight,
  List, ArrowUpDown, X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useIncidents } from '../hooks/useData';
import { isClosedStatus } from '../lib/incidentStatus';
import { GlassCard, PageHeader, SeverityBadge, StatusBadge, RiskScoreBadge, PriorityBadge, SkeletonRow, EmptyState } from '../components/ui';
import { formatDistanceToNow } from 'date-fns';

const PAGE_SIZE = 10;

export function IncidentList() {
  const { profile } = useAuth();
  const { incidents, loading } = useIncidents();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [search, setSearch] = useState(searchParams.get('search') ?? '');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [severityFilter, setSeverityFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'created_at' | 'risk_score' | 'severity'>('created_at');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const s = searchParams.get('search');
    if (s) setSearch(s);
  }, [searchParams]);

  const filtered = useMemo(() => {
    let result = [...incidents];

    // Role-based filtering: employees see only their own
    if (profile?.role === 'employee') {
      result = result.filter((i) => i.reporter_id === profile.id);
    } else if (profile?.role === 'analyst') {
      result = result.filter((i) => i.assigned_analyst_id === profile.id || !i.assigned_analyst_id);
    }

    if (search) {
      const q = search.toLowerCase();
      result = result.filter((i) =>
        i.title.toLowerCase().includes(q) ||
        i.description.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q)
      );
    }

    if (statusFilter !== 'all') {
      result = result.filter((i) => {
        if (statusFilter === 'closed') return isClosedStatus(i.status);
        return i.status === statusFilter;
      });
    }
    if (severityFilter !== 'all') result = result.filter((i) => i.severity === severityFilter);
    if (categoryFilter !== 'all') result = result.filter((i) => i.category === categoryFilter);

    const severityOrder: Record<string, number> = { critical: 4, high: 3, medium: 2, low: 1 };
    result.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'created_at') cmp = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      else if (sortBy === 'risk_score') cmp = a.risk_score - b.risk_score;
      else if (sortBy === 'severity') cmp = (severityOrder[a.severity] ?? 0) - (severityOrder[b.severity] ?? 0);
      return sortDir === 'desc' ? -cmp : cmp;
    });

    return result;
  }, [incidents, profile, search, statusFilter, severityFilter, categoryFilter, sortBy, sortDir]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => { setPage(1); }, [search, statusFilter, severityFilter, categoryFilter]);

  const categories = useMemo(() => [...new Set(incidents.map((i) => i.category))].sort(), [incidents]);

  const toggleSort = (col: 'created_at' | 'risk_score' | 'severity') => {
    if (sortBy === col) setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    else { setSortBy(col); setSortDir('desc'); }
  };

  const hasFilters = search || statusFilter !== 'all' || severityFilter !== 'all' || categoryFilter !== 'all';

  const clearFilters = () => {
    setSearch(''); setStatusFilter('all'); setSeverityFilter('all'); setCategoryFilter('all');
  };

  return (
    <div>
      <PageHeader
        title="Incidents"
        subtitle={profile?.role === 'employee' ? 'Your reported incidents' : profile?.role === 'analyst' ? 'Assigned and unassigned incidents' : 'All organization incidents'}
        action={<button onClick={() => navigate('/incidents/new')} className="btn-primary"><FilePlus className="h-4 w-4" /> Report Incident</button>}
      />

      {/* Filters */}
      <GlassCard className="mb-6 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title, description, or category..."
              className="input-field pl-10"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="select-field w-auto">
              <option value="all">All Status</option>
              <option value="reported">Reported</option>
              <option value="classified">Classified</option>
              <option value="reviewing">Reviewing</option>
              <option value="assigned">Assigned</option>
              <option value="investigating">Investigating</option>
              <option value="resolved">Resolved</option>
              <option value="verified">Verified</option>
              <option value="closed">Closed</option>
            </select>
            <select value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)} className="select-field w-auto">
              <option value="all">All Severity</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="select-field w-auto">
              <option value="all">All Categories</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            {hasFilters && (
              <button onClick={clearFilters} className="btn-ghost"><X className="h-4 w-4" /> Clear</button>
            )}
          </div>
        </div>
      </GlassCard>

      {/* Table */}
      <GlassCard className="overflow-hidden">
        {loading ? (
          <div>
            {[...Array(6)].map((_, i) => <SkeletonRow key={i} />)}
          </div>
        ) : paginated.length === 0 ? (
          <EmptyState
            icon={<List className="h-8 w-8" />}
            title={hasFilters ? "No incidents match your filters" : "No incidents found"}
            message={hasFilters ? "Try adjusting your search or filters." : "Report your first incident to get started."}
            action={!hasFilters ? <button onClick={() => navigate('/incidents/new')} className="btn-primary"><FilePlus className="h-4 w-4" /> Report Incident</button> : <button onClick={clearFilters} className="btn-secondary">Clear Filters</button>}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-700/50">
                    <th className="table-header">Incident</th>
                    <th className="table-header">
                      <button onClick={() => toggleSort('severity')} className="flex items-center gap-1 hover:text-slate-200">
                        Severity <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="table-header">Status</th>
                    <th className="table-header">Priority</th>
                    <th className="table-header">
                      <button onClick={() => toggleSort('risk_score')} className="flex items-center gap-1 hover:text-slate-200">
                        Risk <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="table-header hidden lg:table-cell">Department</th>
                    <th className="table-header">
                      <button onClick={() => toggleSort('created_at')} className="flex items-center gap-1 hover:text-slate-200">
                        Reported <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {paginated.map((inc) => (
                    <tr
                      key={inc.id}
                      onClick={() => navigate(`/incidents/${inc.id}`)}
                      className="cursor-pointer border-b border-slate-700/30 transition-colors hover:bg-slate-700/20"
                    >
                      <td className="table-cell">
                        <div className="max-w-xs">
                          <p className="truncate font-medium text-slate-200">{inc.title}</p>
                          <p className="text-xs text-slate-500">{inc.category}</p>
                        </div>
                      </td>
                      <td className="table-cell"><SeverityBadge severity={inc.severity} /></td>
                      <td className="table-cell"><StatusBadge status={inc.status} /></td>
                      <td className="table-cell"><PriorityBadge priority={inc.priority} /></td>
                      <td className="table-cell"><RiskScoreBadge score={inc.risk_score} /></td>
                      <td className="table-cell hidden lg:table-cell text-slate-400">{inc.department || '—'}</td>
                      <td className="table-cell text-slate-400">{formatDistanceToNow(new Date(inc.created_at), { addSuffix: true })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-700/50 px-4 py-3">
                <p className="text-xs text-slate-500">
                  Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="btn-ghost disabled:opacity-30"
                  >
                    <ChevronLeft className="h-4 w-4" /> Prev
                  </button>
                  <span className="text-sm text-slate-400">{page} / {totalPages}</span>
                  <button
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                    className="btn-ghost disabled:opacity-30"
                  >
                    Next <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </GlassCard>
    </div>
  );
}
