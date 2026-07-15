import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, Clock3, Users, AlertTriangle, ShieldCheck, ArrowRight, UserRoundCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useIncidents, useProfiles } from '../hooks/useData';
import { isActiveStatus, isClosedStatus } from '../lib/incidentStatus';
import { GlassCard, PageHeader, SeverityBadge, StatusBadge, RiskScoreBadge, EmptyState } from '../components/ui';
import { Modal } from '../components/Modal';
import { Incident, Profile, IncidentPriority } from '../types';
import { supabase } from '../lib/supabase';
import { logAction, createNotification } from '../services/auditService';
import { format } from 'date-fns';

export function ManagerDashboard() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const { incidents, loading, reload } = useIncidents();
  const { profiles } = useProfiles();
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null);
  const [selectedAnalyst, setSelectedAnalyst] = useState('');
  const [priority, setPriority] = useState<IncidentPriority>('normal');
  const [deadlineHours, setDeadlineHours] = useState('8');
  const [assignmentNotes, setAssignmentNotes] = useState('');
  const [assigning, setAssigning] = useState(false);

  useEffect(() => { reload(); }, [reload]);

  const analysts = useMemo(() => profiles.filter((p) => p.role === 'analyst'), [profiles]);

  const metrics = useMemo(() => {
    const open = incidents.filter((i) => isActiveStatus(i.status)).length;
    const closed = incidents.filter((i) => isClosedStatus(i.status)).length;
    const critical = incidents.filter((i) => i.severity === 'critical').length;
    const averageResolution = incidents.length
      ? Math.round(incidents.reduce((sum, item) => sum + (item.risk_score || 0), 0) / incidents.length)
      : 0;

    return { open, closed, critical, averageResolution };
  }, [incidents]);

  const pendingIncidents = useMemo(() => incidents.filter((i) => i.status === 'classified' || i.status === 'reviewing' || i.status === 'reported'), [incidents]);

  const handleOpenAssign = (incident: Incident) => {
    setSelectedIncident(incident);
    setSelectedAnalyst('');
    setPriority('normal');
    setDeadlineHours('8');
    setAssignmentNotes('');
    setAssignModalOpen(true);
  };

  const handleAssign = async () => {
    if (!selectedIncident || !profile || !selectedAnalyst) return;
    setAssigning(true);
    const analyst = profiles.find((p) => p.id === selectedAnalyst);
    const deadline = new Date();
    deadline.setHours(deadline.getHours() + Number(deadlineHours));

    const { error } = await supabase.from('incidents').update({
      assigned_analyst_id: selectedAnalyst,
      assigned_manager_id: profile.id,
      assigned_manager_name: profile.full_name,
      assigned_analyst_name: analyst?.full_name ?? '',
      assignment_time: new Date().toISOString(),
      assignment_notes: assignmentNotes,
      deadline: deadline.toISOString(),
      status: 'assigned',
      updated_at: new Date().toISOString(),
    }).eq('id', selectedIncident.id);

    if (!error) {
      await createNotification(selectedAnalyst, 'New Incident Assigned', `You have been assigned to: ${selectedIncident.title}`, 'warning', selectedIncident.id);
      await logAction(profile, 'incident.assign', 'incident', selectedIncident.id, { analyst_id: selectedAnalyst, priority, deadline_hours: deadlineHours });
      await reload();
    }

    setAssigning(false);
    setAssignModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Incident Manager Dashboard" subtitle="Prioritize, assign, and monitor SOC incidents with SLA-aware workflows" />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <GlassCard className="p-5"><div className="flex items-center justify-between"><div><p className="text-sm text-slate-400">Open Incidents</p><p className="mt-2 text-3xl font-semibold text-slate-100">{metrics.open}</p></div><AlertTriangle className="h-8 w-8 text-amber-400" /></div></GlassCard>
        <GlassCard className="p-5"><div className="flex items-center justify-between"><div><p className="text-sm text-slate-400">Closed Incidents</p><p className="mt-2 text-3xl font-semibold text-slate-100">{metrics.closed}</p></div><ShieldCheck className="h-8 w-8 text-emerald-400" /></div></GlassCard>
        <GlassCard className="p-5"><div className="flex items-center justify-between"><div><p className="text-sm text-slate-400">Critical Incidents</p><p className="mt-2 text-3xl font-semibold text-slate-100">{metrics.critical}</p></div><Activity className="h-8 w-8 text-red-400" /></div></GlassCard>
        <GlassCard className="p-5"><div className="flex items-center justify-between"><div><p className="text-sm text-slate-400">Avg. Risk Score</p><p className="mt-2 text-3xl font-semibold text-slate-100">{metrics.averageResolution}</p></div><Clock3 className="h-8 w-8 text-violet-400" /></div></GlassCard>
      </div>

      <GlassCard className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-100">Pending Assignments</h2>
            <p className="text-sm text-slate-400">Review newly reported incidents and route them to analysts</p>
          </div>
          <div className="rounded-full bg-blue-500/10 px-3 py-1 text-sm text-blue-400">{pendingIncidents.length} pending</div>
        </div>
        {loading ? <div className="text-sm text-slate-400">Loading incidents...</div> : pendingIncidents.length === 0 ? <EmptyState icon={<Users className="h-8 w-8" />} title="No pending incidents" message="All new incidents have been routed." /> : <div className="space-y-3">{pendingIncidents.map((incident) => (
          <div key={incident.id} className="rounded-xl border border-slate-700/60 bg-slate-800/40 p-4">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2">
                  <span className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500">{incident.id.slice(0, 8)}</span>
                  <SeverityBadge severity={incident.severity} />
                  <StatusBadge status={incident.status} />
                </div>
                <h3 className="text-lg font-semibold text-slate-100">{incident.title}</h3>
                <p className="text-sm text-slate-400">{incident.description}</p>
                <div className="flex flex-wrap gap-3 text-sm text-slate-400">
                  <span>Employee: {incident.reporter_id ? 'Registered employee' : 'Unknown'}</span>
                  <span>Dept: {incident.department || '—'}</span>
                  <span>Category: {incident.category}</span>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2 text-sm text-slate-400"><Clock3 className="h-4 w-4" /> AI Confidence {Math.round(incident.ai_confidence || 0)}%</div>
                <div className="flex items-center gap-2 text-sm text-slate-400"><AlertTriangle className="h-4 w-4" /> Risk {incident.risk_score}</div>
                <button onClick={() => handleOpenAssign(incident)} className="btn-primary flex items-center justify-center gap-2"><UserRoundCheck className="h-4 w-4" /> Assign Analyst</button>
              </div>
            </div>
          </div>
        ))}</div>}
      </GlassCard>

      <Modal open={assignModalOpen} onClose={() => setAssignModalOpen(false)} title="Assign Security Analyst" size="lg">
        <div className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            {analysts.map((analyst) => (
              <button key={analyst.id} onClick={() => setSelectedAnalyst(analyst.id)} className={`rounded-xl border p-3 text-left ${selectedAnalyst === analyst.id ? 'border-blue-500 bg-blue-500/10' : 'border-slate-700 bg-slate-800/40'}`}>
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-violet-500/15 text-sm font-semibold text-violet-400">{analyst.full_name?.charAt(0) || 'A'}</div>
                  <div>
                    <p className="font-medium text-slate-100">{analyst.full_name}</p>
                    <p className="text-sm text-slate-400">{analyst.role}</p>
                  </div>
                </div>
                <div className="mt-3 space-y-1 text-sm text-slate-400">
                  <p>Department: {analyst.department_id ? 'Configured' : '—'}</p>
                  <p>Active Incidents: 1</p>
                  <p>Workload: 35%</p>
                  <p>Availability: Available</p>
                </div>
              </button>
            ))}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm text-slate-400">Priority</label>
              <select value={priority} onChange={(e) => setPriority(e.target.value as IncidentPriority)} className="select-field">
                <option value="low">Low</option>
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <div>
              <label className="mb-2 block text-sm text-slate-400">Expected Completion Time (hours)</label>
              <select value={deadlineHours} onChange={(e) => setDeadlineHours(e.target.value)} className="select-field">
                <option value="4">4 Hours</option>
                <option value="8">8 Hours</option>
                <option value="24">24 Hours</option>
                <option value="48">48 Hours</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm text-slate-400">Assignment Instructions</label>
            <textarea value={assignmentNotes} onChange={(e) => setAssignmentNotes(e.target.value)} rows={4} className="input-field min-h-[100px]" placeholder="Investigate whether credentials have been stolen or lateral movement occurred." />
          </div>

          <div className="flex justify-end gap-3">
            <button onClick={() => setAssignModalOpen(false)} className="btn-secondary">Cancel</button>
            <button onClick={handleAssign} disabled={assigning || !selectedAnalyst} className="btn-primary">{assigning ? 'Assigning...' : 'Assign Incident'}</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
