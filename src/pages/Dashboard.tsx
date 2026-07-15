import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Link } from 'react-router-dom';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import {
  ShieldAlert, Activity, CheckCircle2, Clock, Users, AlertTriangle,
  FilePlus, ArrowRight, Bug, Network, Lock, Cloud, Mail, Server,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useIncidents, useProfiles } from '../hooks/useData';
import { isActiveStatus, isClosedStatus, isResolvedStatus } from '../lib/incidentStatus';
import { KPICard, GlassCard, SeverityBadge, StatusBadge, RiskScoreBadge, SkeletonCard, PageHeader, EmptyState } from '../components/ui';
import { formatDistanceToNow } from 'date-fns';

const categoryIcons: Record<string, React.ReactNode> = {
  Phishing: <Mail className="h-4 w-4" />,
  Malware: <Bug className="h-4 w-4" />,
  Ransomware: <Lock className="h-4 w-4" />,
  'Data Breach': <AlertTriangle className="h-4 w-4" />,
  'Unauthorized Login': <Lock className="h-4 w-4" />,
  'Network Attack': <Network className="h-4 w-4" />,
  'Cloud Security Incident': <Cloud className="h-4 w-4" />,
  'Endpoint Compromise': <Server className="h-4 w-4" />,
};

export function Dashboard() {
  const { profile } = useAuth();
  const { incidents, loading } = useIncidents();
  const { profiles } = useProfiles();
  const navigate = useNavigate();

  const stats = useMemo(() => {
    const total = incidents.length;
    const active = incidents.filter((i) => isActiveStatus(i.status)).length;
    const closed = incidents.filter((i) => isClosedStatus(i.status)).length;
    const critical = incidents.filter((i) => i.severity === 'critical' && isActiveStatus(i.status)).length;
    const myIncidents = profile ? incidents.filter((i) => i.reporter_id === profile.id) : [];
    const myActive = myIncidents.filter((i) => isActiveStatus(i.status)).length;
    const assignedToMe = profile ? incidents.filter((i) => i.assigned_analyst_id === profile.id) : [];
    const assignedActive = assignedToMe.filter((i) => isActiveStatus(i.status)).length;

    const resolved = incidents.filter((i) => isResolvedStatus(i.status));
    const avgResolutionMs = resolved.length > 0
      ? resolved.reduce((acc, i) => {
          const end = i.closed_at ? new Date(i.closed_at).getTime() : new Date(i.updated_at).getTime();
          return acc + (end - new Date(i.created_at).getTime());
        }, 0) / resolved.length
      : 0;

    const avgResponseMs = incidents.length > 0
      ? incidents.filter((i) => i.assigned_analyst_id).reduce((acc, i) => {
          return acc + (new Date(i.updated_at).getTime() - new Date(i.created_at).getTime());
        }, 0) / Math.max(1, incidents.filter((i) => i.assigned_analyst_id).length)
      : 0;

    return {
      total, active, closed, critical,
      myIncidents: myIncidents.length, myActive,
      assignedToMe: assignedToMe.length, assignedActive,
      avgResolutionHours: Math.round(avgResolutionMs / (1000 * 60 * 60)),
      avgResponseHours: Math.round(avgResponseMs / (1000 * 60 * 60)),
    };
  }, [incidents, profile]);

  const monthlyTrend = useMemo(() => {
    const months: Record<string, { month: string; incidents: number; resolved: number }> = {};
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = d.toLocaleDateString('en', { month: 'short' });
      months[key] = { month: key, incidents: 0, resolved: 0 };
    }
    incidents.forEach((inc) => {
      const d = new Date(inc.created_at);
      const key = d.toLocaleDateString('en', { month: 'short' });
      if (months[key]) months[key].incidents++;
      if (isResolvedStatus(inc.status)) {
        const rd = new Date(inc.closed_at ?? inc.updated_at);
        const rkey = rd.toLocaleDateString('en', { month: 'short' });
        if (months[rkey]) months[rkey].resolved++;
      }
    });
    return Object.values(months);
  }, [incidents]);

  const categoryDist = useMemo(() => {
    const counts: Record<string, number> = {};
    incidents.forEach((i) => { counts[i.category] = (counts[i.category] ?? 0) + 1; });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name, value]) => ({ name, value }));
  }, [incidents]);

  const severityDist = useMemo(() => {
    const counts: Record<string, number> = { low: 0, medium: 0, high: 0, critical: 0 };
    incidents.forEach((i) => { counts[i.severity] = (counts[i.severity] ?? 0) + 1; });
    return [
      { name: 'Low', value: counts.low, color: '#3b82f6' },
      { name: 'Medium', value: counts.medium, color: '#f59e0b' },
      { name: 'High', value: counts.high, color: '#f97316' },
      { name: 'Critical', value: counts.critical, color: '#ef4444' },
    ];
  }, [incidents]);

  const departmentAttacks = useMemo(() => {
    const counts: Record<string, number> = {};
    incidents.forEach((i) => {
      const dept = i.department || 'Unknown';
      counts[dept] = (counts[dept] ?? 0) + 1;
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, value]) => ({ name, value }));
  }, [incidents]);

  const analystWorkload = useMemo(() => {
    const counts: Record<string, { name: string; active: number; total: number }> = {};
    profiles.forEach((p) => {
      if (p.role === 'analyst') counts[p.id] = { name: p.full_name, active: 0, total: 0 };
    });
    incidents.forEach((i) => {
      if (i.assigned_analyst_id && counts[i.assigned_analyst_id]) {
        counts[i.assigned_analyst_id].total++;
        if (isActiveStatus(i.status)) counts[i.assigned_analyst_id].active++;
      }
    });
    return Object.values(counts).sort((a, b) => b.active - a.active);
  }, [incidents, profiles]);

  const topThreats = useMemo(() => {
    return incidents
      .filter((i) => !isClosedStatus(i.status))
      .sort((a, b) => b.risk_score - a.risk_score)
      .slice(0, 5);
  }, [incidents]);

  const recentIncidents = useMemo(() => incidents.slice(0, 6), [incidents]);

  if (loading) {
    return (
      <div>
        <PageHeader title="Dashboard" subtitle="Loading your overview..." />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => <SkeletonCard key={i} />)}
        </div>
        <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="skeleton h-80 rounded-2xl" />
          <div className="skeleton h-80 rounded-2xl" />
        </div>
      </div>
    );
  }

  const isEmployee = profile?.role === 'employee';
  const isAnalyst = profile?.role === 'analyst';

  const roleLabels: Record<string, string> = {
    employee: 'Employee',
    analyst: 'Security Analyst',
    manager: 'Incident Manager',
    admin: 'Administrator',
  };
  const roleColors: Record<string, string> = {
    employee: 'bg-blue-500/15 text-blue-400 border border-blue-500/30',
    analyst: 'bg-violet-500/15 text-violet-400 border border-violet-500/30',
    manager: 'bg-amber-500/15 text-amber-400 border border-amber-500/30',
    admin: 'bg-red-500/15 text-red-400 border border-red-500/30',
  };

  return (
    <div>
      <PageHeader
        title={`Welcome, ${profile?.full_name?.split(' ')[0] ?? 'User'}`}
        subtitle={isEmployee ? 'Report and track your security incidents' : isAnalyst ? 'Review and investigate assigned incidents' : 'Monitor your organization\'s security posture'}
        action={
          <div className="flex items-center gap-3">
            <span className={`badge ${roleColors[profile?.role ?? 'employee']}`}>
              {roleLabels[profile?.role ?? 'employee']}
            </span>
            <button onClick={() => navigate('/incidents/new')} className="btn-primary">
              <FilePlus className="h-4 w-4" /> Report Incident
            </button>
          </div>
        }
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {isEmployee ? (
          <>
            <KPICard label="My Reports" value={stats.myIncidents} icon={<FilePlus className="h-5 w-5" />} accent="blue" />
            <KPICard label="Active" value={stats.myActive} icon={<Activity className="h-5 w-5" />} accent="amber" />
            <KPICard label="Resolved" value={stats.myIncidents - stats.myActive} icon={<CheckCircle2 className="h-5 w-5" />} accent="emerald" />
            <KPICard label="Critical" value={incidents.filter((i) => i.reporter_id === profile?.id && i.severity === 'critical' && i.status !== 'closed').length} icon={<ShieldAlert className="h-5 w-5" />} accent="red" />
          </>
        ) : isAnalyst ? (
          <>
            <KPICard label="Assigned to Me" value={stats.assignedToMe} icon={<Users className="h-5 w-5" />} accent="blue" />
            <KPICard label="Active" value={stats.assignedActive} icon={<Activity className="h-5 w-5" />} accent="amber" />
            <KPICard label="Resolved" value={stats.assignedToMe - stats.assignedActive} icon={<CheckCircle2 className="h-5 w-5" />} accent="emerald" />
            <KPICard label="Avg Resolution" value={`${stats.avgResolutionHours}h`} icon={<Clock className="h-5 w-5" />} accent="violet" />
          </>
        ) : (
          <>
            <KPICard label="Total Incidents" value={stats.total} icon={<ShieldAlert className="h-5 w-5" />} accent="blue" />
            <KPICard label="Active" value={stats.active} icon={<Activity className="h-5 w-5" />} accent="amber" />
            <KPICard label="Closed" value={stats.closed} icon={<CheckCircle2 className="h-5 w-5" />} accent="emerald" />
            <KPICard label="Critical" value={stats.critical} icon={<AlertTriangle className="h-5 w-5" />} accent="red" />
          </>
        )}
      </div>

      {/* Charts Row 1 */}
      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <GlassCard className="lg:col-span-2 p-6">
          <h3 className="text-sm font-semibold text-slate-200">Incident Trends (6 months)</h3>
          <p className="text-xs text-slate-500 mb-4">Monthly incidents vs resolved</p>
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={monthlyTrend}>
              <defs>
                <linearGradient id="incGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="resGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="month" stroke="#64748b" fontSize={12} />
              <YAxis stroke="#64748b" fontSize={12} />
              <Tooltip
                contentStyle={{ background: '#0f172a', border: '1px solid #334155', borderRadius: '8px', fontSize: '13px' }}
                labelStyle={{ color: '#94a3b8' }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Area type="monotone" dataKey="incidents" name="New Incidents" stroke="#3b82f6" strokeWidth={2} fill="url(#incGrad)" />
              <Area type="monotone" dataKey="resolved" name="Resolved" stroke="#10b981" strokeWidth={2} fill="url(#resGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        </GlassCard>

        <GlassCard className="p-6">
          <h3 className="text-sm font-semibold text-slate-200">Severity Distribution</h3>
          <p className="text-xs text-slate-500 mb-4">By severity level</p>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={severityDist} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={3}>
                {severityDist.map((entry, i) => <Cell key={i} fill={entry.color} />)}
              </Pie>
              <Tooltip
                contentStyle={{ background: '#0f172a', border: '1px solid #334155', borderRadius: '8px', fontSize: '13px' }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
            </PieChart>
          </ResponsiveContainer>
        </GlassCard>
      </div>

      {/* Charts Row 2 */}
      {!isEmployee && (
        <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <GlassCard className="p-6">
            <h3 className="text-sm font-semibold text-slate-200">Incidents by Category</h3>
            <p className="text-xs text-slate-500 mb-4">Top incident types</p>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={categoryDist} layout="vertical" margin={{ left: 80 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis type="number" stroke="#64748b" fontSize={12} />
                <YAxis type="category" dataKey="name" stroke="#64748b" fontSize={11} width={80} />
                <Tooltip
                  contentStyle={{ background: '#0f172a', border: '1px solid #334155', borderRadius: '8px', fontSize: '13px' }}
                />
                <Bar dataKey="value" fill="#3b82f6" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </GlassCard>

          <GlassCard className="p-6">
            <h3 className="text-sm font-semibold text-slate-200">Department-wise Attacks</h3>
            <p className="text-xs text-slate-500 mb-4">Affected departments</p>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={departmentAttacks}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" stroke="#64748b" fontSize={10} angle={-25} textAnchor="end" height={60} />
                <YAxis stroke="#64748b" fontSize={12} />
                <Tooltip
                  contentStyle={{ background: '#0f172a', border: '1px solid #334155', borderRadius: '8px', fontSize: '13px' }}
                />
                <Bar dataKey="value" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </GlassCard>
        </div>
      )}

      {/* Analyst Workload + Top Threats */}
      {!isEmployee && (
        <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <GlassCard className="p-6">
            <h3 className="text-sm font-semibold text-slate-200">Analyst Workload</h3>
            <p className="text-xs text-slate-500 mb-4">Active vs total assignments</p>
            {analystWorkload.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">No analysts assigned yet</p>
            ) : (
              <div className="space-y-3">
                {analystWorkload.map((a) => (
                  <div key={a.name} className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-violet-500/15 text-xs font-semibold text-violet-400">
                      {a.name.charAt(0)}
                    </div>
                    <div className="flex-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-300">{a.name}</span>
                        <span className="text-slate-500">{a.active} active / {a.total} total</span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-700/40">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-blue-500 to-violet-500 transition-all"
                          style={{ width: `${a.total > 0 ? (a.active / a.total) * 100 : 0}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </GlassCard>

          <GlassCard className="p-6">
            <h3 className="text-sm font-semibold text-slate-200">Top Active Threats</h3>
            <p className="text-xs text-slate-500 mb-4">Highest risk scores</p>
            {topThreats.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">No active threats</p>
            ) : (
              <div className="space-y-2">
                {topThreats.map((inc) => (
                  <Link
                    key={inc.id}
                    to={`/incidents/${inc.id}`}
                    className="flex items-center gap-3 rounded-lg border border-slate-700/40 bg-slate-800/30 p-3 transition-all hover:border-blue-500/40 hover:bg-slate-800/50"
                  >
                    <div className="rounded-lg bg-slate-700/40 p-2 text-slate-400">
                      {categoryIcons[inc.category] ?? <AlertTriangle className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-200">{inc.title}</p>
                      <p className="text-xs text-slate-500">{inc.category}</p>
                    </div>
                    <RiskScoreBadge score={inc.risk_score} />
                  </Link>
                ))}
              </div>
            )}
          </GlassCard>
        </div>
      )}

      {/* Recent Incidents Table */}
      <GlassCard className="mt-6 p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-slate-200">
            {isEmployee ? 'My Recent Reports' : 'Recent Incidents'}
          </h3>
          <Link to="/incidents" className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300">
            View all <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
        {recentIncidents.length === 0 ? (
          <EmptyState
            icon={<ShieldAlert className="h-8 w-8" />}
            title="No incidents yet"
            message="Report your first security incident to get started."
            action={<button onClick={() => navigate('/incidents/new')} className="btn-primary"><FilePlus className="h-4 w-4" /> Report Incident</button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-700/50">
                  <th className="table-header">Incident</th>
                  <th className="table-header">Severity</th>
                  <th className="table-header">Status</th>
                  <th className="table-header hidden md:table-cell">Risk</th>
                  <th className="table-header hidden md:table-cell">Reported</th>
                </tr>
              </thead>
              <tbody>
                {recentIncidents.map((inc) => (
                  <tr
                    key={inc.id}
                    onClick={() => navigate(`/incidents/${inc.id}`)}
                    className="cursor-pointer border-b border-slate-700/30 transition-colors hover:bg-slate-700/20"
                  >
                    <td className="table-cell">
                      <div className="flex items-center gap-2">
                        <div className="rounded-lg bg-slate-700/40 p-1.5 text-slate-400">
                          {categoryIcons[inc.category] ?? <AlertTriangle className="h-3.5 w-3.5" />}
                        </div>
                        <div>
                          <p className="font-medium text-slate-200">{inc.title}</p>
                          <p className="text-xs text-slate-500">{inc.category}</p>
                        </div>
                      </div>
                    </td>
                    <td className="table-cell"><SeverityBadge severity={inc.severity} /></td>
                    <td className="table-cell"><StatusBadge status={inc.status} /></td>
                    <td className="table-cell hidden md:table-cell"><RiskScoreBadge score={inc.risk_score} /></td>
                    <td className="table-cell hidden md:table-cell text-slate-400">
                      {formatDistanceToNow(new Date(inc.created_at), { addSuffix: true })}
                    </td>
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
