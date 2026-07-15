import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClipboardList, Clock3, ShieldCheck, UserRound, ArrowRight, FileText, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useIncidents, useProfiles } from '../hooks/useData';
import { GlassCard, PageHeader, SeverityBadge, StatusBadge, PriorityBadge, EmptyState } from '../components/ui';
import { Incident } from '../types';
import { format } from 'date-fns';

export function AnalystDashboard() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const { incidents, loading } = useIncidents();
  const { profiles } = useProfiles();

  const assignedIncidents = useMemo(() => incidents.filter((incident) => incident.assigned_analyst_id === profile?.id), [incidents, profile]);

  const getManagerName = (incident: Incident) => incident.assigned_manager_name || profiles.find((p) => p.id === incident.assigned_manager_id)?.full_name || '—';

  return (
    <div className="space-y-6">
      <PageHeader title="Security Analyst Dashboard" subtitle="Focus on assigned incidents and complete investigation workflows" />

      <div className="grid gap-4 md:grid-cols-3">
        <GlassCard className="p-5"><div className="flex items-center justify-between"><div><p className="text-sm text-slate-400">Assigned Incidents</p><p className="mt-2 text-3xl font-semibold text-slate-100">{assignedIncidents.length}</p></div><ClipboardList className="h-8 w-8 text-blue-400" /></div></GlassCard>
        <GlassCard className="p-5"><div className="flex items-center justify-between"><div><p className="text-sm text-slate-400">In Progress</p><p className="mt-2 text-3xl font-semibold text-slate-100">{assignedIncidents.filter((i) => i.status === 'investigating' || i.status === 'pending_verification').length}</p></div><Clock3 className="h-8 w-8 text-amber-400" /></div></GlassCard>
        <GlassCard className="p-5"><div className="flex items-center justify-between"><div><p className="text-sm text-slate-400">Resolved</p><p className="mt-2 text-3xl font-semibold text-slate-100">{assignedIncidents.filter((i) => i.status === 'resolved' || i.status === 'verified' || i.status === 'closed').length}</p></div><ShieldCheck className="h-8 w-8 text-emerald-400" /></div></GlassCard>
      </div>

      <GlassCard className="p-5">
        {loading ? <div className="text-sm text-slate-400">Loading assigned incidents...</div> : assignedIncidents.length === 0 ? <EmptyState icon={<ClipboardList className="h-8 w-8" />} title="No incidents assigned" message="No incidents are currently assigned to you." /> : <div className="space-y-3">{assignedIncidents.map((incident) => (
          <div key={incident.id} className="rounded-xl border border-slate-700/60 bg-slate-800/40 p-4">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2">
                  <span className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500">{incident.id.slice(0, 8)}</span>
                  <SeverityBadge severity={incident.severity} />
                  <StatusBadge status={incident.status} />
                  <PriorityBadge priority={incident.priority as any} />
                </div>
                <h3 className="text-lg font-semibold text-slate-100">{incident.title}</h3>
                <p className="text-sm text-slate-400">{incident.description}</p>
                <div className="flex flex-wrap gap-3 text-sm text-slate-400">
                  <span><UserRound className="mr-1 inline h-4 w-4" />Manager: {getManagerName(incident)}</span>
                  <span>Dept: {incident.department || '—'}</span>
                  <span>Category: {incident.category}</span>
                  <span>Risk: {incident.risk_score}</span>
                </div>
                <div className="flex flex-wrap gap-3 text-sm text-slate-400">
                  <span>Assigned: {incident.assignment_time ? format(new Date(incident.assignment_time), 'PPp') : '—'}</span>
                  <span>Deadline: {incident.deadline ? format(new Date(incident.deadline), 'PPp') : '—'}</span>
                </div>
              </div>
              <button onClick={() => navigate(`/incidents/${incident.id}`)} className="btn-primary flex items-center justify-center gap-2"><FileText className="h-4 w-4" /> Investigate</button>
            </div>
          </div>
        ))}</div>}
      </GlassCard>
    </div>
  );
}
