import { useMemo, useState } from 'react';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import { TrendingUp, Clock, Activity, ShieldAlert } from 'lucide-react';
import { useIncidents } from '../hooks/useData';
import { isActiveStatus, isClosedStatus, isResolvedStatus } from '../lib/incidentStatus';
import { GlassCard, PageHeader, KPICard, SkeletonCard } from '../components/ui';

const CHART_COLORS = ['#3b82f6', '#8b5cf6', '#ef4444', '#f59e0b', '#10b981', '#06b6d4', '#ec4899', '#6366f1', '#14b8a6', '#f97316'];

export function Analytics() {
  const { incidents, loading } = useIncidents();
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | '90d' | 'all'>('30d');

  const filtered = useMemo(() => {
    if (timeRange === 'all') return incidents;
    const days = timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : 90;
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    return incidents.filter((i) => new Date(i.created_at).getTime() >= cutoff);
  }, [incidents, timeRange]);

  const stats = useMemo(() => {
    const total = filtered.length;
    const active = filtered.filter((i) => isActiveStatus(i.status)).length;
    const closed = filtered.filter((i) => isClosedStatus(i.status)).length;
    const critical = filtered.filter((i) => i.severity === 'critical').length;
    const avgRisk = total > 0 ? Math.round(filtered.reduce((acc, i) => acc + i.risk_score, 0) / total) : 0;
    const resolved = filtered.filter((i) => isResolvedStatus(i.status));
    const avgResolutionHours = resolved.length > 0
      ? Math.round(resolved.reduce((acc, i) => {
          const end = i.closed_at ? new Date(i.closed_at).getTime() : new Date(i.updated_at).getTime();
          return acc + (end - new Date(i.created_at).getTime());
        }, 0) / resolved.length / (1000 * 60 * 60))
      : 0;

    return { total, active, closed, critical, avgRisk, avgResolutionHours };
  }, [filtered]);

  const monthlyTrend = useMemo(() => {
    const months: Record<string, { month: string; incidents: number; resolved: number; critical: number }> = {};
    const now = new Date();
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = d.toLocaleDateString('en', { month: 'short', year: '2-digit' });
      months[key] = { month: key, incidents: 0, resolved: 0, critical: 0 };
    }
    filtered.forEach((inc) => {
      const d = new Date(inc.created_at);
      const key = d.toLocaleDateString('en', { month: 'short', year: '2-digit' });
      if (months[key]) {
        months[key].incidents++;
        if (inc.severity === 'critical') months[key].critical++;
      }
      if (isResolvedStatus(inc.status)) {
        const rd = new Date(inc.closed_at ?? inc.updated_at);
        const rkey = rd.toLocaleDateString('en', { month: 'short', year: '2-digit' });
        if (months[rkey]) months[rkey].resolved++;
      }
    });
    return Object.values(months);
  }, [filtered]);

  const categoryDist = useMemo(() => {
    const counts: Record<string, number> = {};
    filtered.forEach((i) => { counts[i.category] = (counts[i.category] ?? 0) + 1; });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([name, value]) => ({ name, value }));
  }, [filtered]);

  const severityDist = useMemo(() => {
    const counts: Record<string, number> = { low: 0, medium: 0, high: 0, critical: 0 };
    filtered.forEach((i) => { counts[i.severity]++; });
    return [
      { name: 'Low', value: counts.low, fill: '#3b82f6' },
      { name: 'Medium', value: counts.medium, fill: '#f59e0b' },
      { name: 'High', value: counts.high, fill: '#f97316' },
      { name: 'Critical', value: counts.critical, fill: '#ef4444' },
    ];
  }, [filtered]);

  const statusDist = useMemo(() => {
    const counts: Record<string, number> = {};
    filtered.forEach((i) => { counts[i.status] = (counts[i.status] ?? 0) + 1; });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [filtered]);

  const departmentDist = useMemo(() => {
    const counts: Record<string, number> = {};
    filtered.forEach((i) => { const d = i.department || 'Unknown'; counts[d] = (counts[d] ?? 0) + 1; });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([name, value]) => ({ name, value }));
  }, [filtered]);

  const riskDistribution = useMemo(() => {
    const buckets = { '0-25': 0, '26-50': 0, '51-75': 0, '76-100': 0 };
    filtered.forEach((i) => {
      if (i.risk_score <= 25) buckets['0-25']++;
      else if (i.risk_score <= 50) buckets['26-50']++;
      else if (i.risk_score <= 75) buckets['51-75']++;
      else buckets['76-100']++;
    });
    return Object.entries(buckets).map(([name, value]) => ({ name, value }));
  }, [filtered]);

  if (loading) {
    return (
      <div>
        <PageHeader title="Analytics" subtitle="Loading analytics..." />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => <SkeletonCard key={i} />)}
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Analytics"
        subtitle="Security posture and incident analytics"
        action={
          <div className="flex gap-2">
            <select value={timeRange} onChange={(e) => setTimeRange(e.target.value as any)} className="select-field w-auto">
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
              <option value="all">All time</option>
            </select>
          </div>
        }
      />

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KPICard label="Total Incidents" value={stats.total} icon={<ShieldAlert className="h-5 w-5" />} accent="blue" />
        <KPICard label="Active" value={stats.active} icon={<Activity className="h-5 w-5" />} accent="amber" />
        <KPICard label="Avg Risk Score" value={stats.avgRisk} icon={<TrendingUp className="h-5 w-5" />} accent="violet" />
        <KPICard label="Avg Resolution" value={`${stats.avgResolutionHours}h`} icon={<Clock className="h-5 w-5" />} accent="emerald" />
      </div>

      {/* Trend Chart */}
      <GlassCard className="mt-6 p-6">
        <h3 className="text-sm font-semibold text-slate-200 mb-1">12-Month Incident Trend</h3>
        <p className="text-xs text-slate-500 mb-4">Incidents, resolutions, and critical alerts over time</p>
        <ResponsiveContainer width="100%" height={320}>
          <AreaChart data={monthlyTrend}>
            <defs>
              <linearGradient id="incG" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="resG" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="critG" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#ef4444" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="month" stroke="#64748b" fontSize={11} />
            <YAxis stroke="#64748b" fontSize={12} />
            <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #334155', borderRadius: '8px', fontSize: '13px' }} />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
            <Area type="monotone" dataKey="incidents" name="Incidents" stroke="#3b82f6" strokeWidth={2} fill="url(#incG)" />
            <Area type="monotone" dataKey="resolved" name="Resolved" stroke="#10b981" strokeWidth={2} fill="url(#resG)" />
            <Area type="monotone" dataKey="critical" name="Critical" stroke="#ef4444" strokeWidth={2} fill="url(#critG)" />
          </AreaChart>
        </ResponsiveContainer>
      </GlassCard>

      {/* Row: Category + Severity */}
      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <GlassCard className="p-6">
          <h3 className="text-sm font-semibold text-slate-200 mb-1">Incidents by Category</h3>
          <p className="text-xs text-slate-500 mb-4">Distribution across incident types</p>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={categoryDist} layout="vertical" margin={{ left: 80 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis type="number" stroke="#64748b" fontSize={12} />
              <YAxis type="category" dataKey="name" stroke="#64748b" fontSize={10} width={80} />
              <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #334155', borderRadius: '8px', fontSize: '13px' }} />
              <Bar dataKey="value" fill="#3b82f6" radius={[0, 4, 4, 0]}>
                {categoryDist.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </GlassCard>

        <GlassCard className="p-6">
          <h3 className="text-sm font-semibold text-slate-200 mb-1">Severity Distribution</h3>
          <p className="text-xs text-slate-500 mb-4">By severity level</p>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={severityDist} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={3}>
                {severityDist.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
              </Pie>
              <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #334155', borderRadius: '8px', fontSize: '13px' }} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
            </PieChart>
          </ResponsiveContainer>
        </GlassCard>
      </div>

      {/* Row: Status + Department */}
      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <GlassCard className="p-6">
          <h3 className="text-sm font-semibold text-slate-200 mb-1">Status Breakdown</h3>
          <p className="text-xs text-slate-500 mb-4">Current lifecycle state distribution</p>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={statusDist}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="name" stroke="#64748b" fontSize={10} angle={-25} textAnchor="end" height={70} />
              <YAxis stroke="#64748b" fontSize={12} />
              <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #334155', borderRadius: '8px', fontSize: '13px' }} />
              <Bar dataKey="value" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </GlassCard>

        <GlassCard className="p-6">
          <h3 className="text-sm font-semibold text-slate-200 mb-1">Department-wise Attacks</h3>
          <p className="text-xs text-slate-500 mb-4">Affected departments</p>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={departmentDist} layout="vertical" margin={{ left: 80 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis type="number" stroke="#64748b" fontSize={12} />
              <YAxis type="category" dataKey="name" stroke="#64748b" fontSize={10} width={80} />
              <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #334155', borderRadius: '8px', fontSize: '13px' }} />
              <Bar dataKey="value" fill="#06b6d4" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </GlassCard>
      </div>

      {/* Risk Distribution */}
      <GlassCard className="mt-6 p-6">
        <h3 className="text-sm font-semibold text-slate-200 mb-1">Risk Score Distribution</h3>
        <p className="text-xs text-slate-500 mb-4">Incidents grouped by risk score range</p>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={riskDistribution}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
            <YAxis stroke="#64748b" fontSize={12} />
            <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #334155', borderRadius: '8px', fontSize: '13px' }} />
            <Bar dataKey="value" radius={[4, 4, 0, 0]}>
              <Cell fill="#10b981" />
              <Cell fill="#f59e0b" />
              <Cell fill="#f97316" />
              <Cell fill="#ef4444" />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </GlassCard>
    </div>
  );
}
