import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, Sparkles, CheckCircle2, Users,
  FileWarning, AlertTriangle, Upload, Trash2, Send,
  Microscope, CheckCheck, Lightbulb, History, Loader2, Link2, Download,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useProfiles } from '../hooks/useData';
import { GlassCard, SeverityBadge, StatusBadge, RiskScoreBadge, PriorityBadge, EmptyState } from '../components/ui';
import { Modal, ConfirmDialog } from '../components/Modal';
import { Incident, InvestigationNote, Evidence, IncidentSeverity, IncidentPriority } from '../types';
import { supabase } from '../lib/supabase';
import { isClosedStatus } from '../lib/incidentStatus';
import { logAction, createNotification } from '../services/auditService';
import { generateSummary, suggestRootCause, getRecommendations, calculateRiskScore } from '../services/aiService';
import { format } from 'date-fns';
import { jsPDF } from 'jspdf';

export function IncidentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const { toast } = useToast();
  const { profiles } = useProfiles();

  const [incident, setIncident] = useState<Incident | null>(null);
  const [notes, setNotes] = useState<InvestigationNote[]>([]);
  const [evidence, setEvidence] = useState<Evidence[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [newNote, setNewNote] = useState('');
  const [noteSummary, setNoteSummary] = useState('');
  const [summarizing, setSummarizing] = useState(false);
  const [addingNote, setAddingNote] = useState(false);

  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [selectedAnalyst, setSelectedAnalyst] = useState('');
  const [rootCauseModal, setRootCauseModal] = useState(false);
  const [rootCauseText, setRootCauseText] = useState('');
  const [suggestedRootCause, setSuggestedRootCause] = useState('');
  const [resolutionModal, setResolutionModal] = useState(false);
  const [resolutionText, setResolutionText] = useState('');
  const [recommendations, setRecommendations] = useState<string[]>([]);
  const [closeConfirm, setCloseConfirm] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [workflowStatus, setWorkflowStatus] = useState<Incident['status'] | null>(null);

  const loadIncident = useCallback(async () => {
    if (!id) return;
    const { data } = await supabase.from('incidents').select('*').eq('id', id).maybeSingle();
    setIncident(data as Incident | null);

    const { data: notesData } = await supabase
      .from('investigation_notes')
      .select('*')
      .eq('incident_id', id)
      .order('created_at', { ascending: false });
    setNotes((notesData as InvestigationNote[]) ?? []);

    const { data: evidenceData } = await supabase
      .from('evidence')
      .select('*')
      .eq('incident_id', id)
      .order('created_at', { ascending: false });
    setEvidence((evidenceData as Evidence[]) ?? []);

    const { data: logsData } = await supabase
      .from('audit_logs')
      .select('*')
      .eq('entity_id', id)
      .order('created_at', { ascending: false });
    setAuditLogs(logsData ?? []);

    setLoading(false);
  }, [id]);

  useEffect(() => { loadIncident(); }, [loadIncident]);

  useEffect(() => {
    if (incident?.status === 'closed' || incident?.verified) {
      setWorkflowStatus('closed');
    } else if (incident?.status === 'verified') {
      setWorkflowStatus('verified');
    } else {
      setWorkflowStatus(null);
    }
  }, [incident?.status, incident?.verified]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
      </div>
    );
  }

  if (!incident) {
    return (
      <EmptyState
        icon={<AlertTriangle className="h-8 w-8" />}
        title="Incident not found"
        message="The incident you're looking for doesn't exist or has been removed."
        action={<button onClick={() => navigate('/incidents')} className="btn-primary">Back to Incidents</button>}
      />
    );
  }

  const canInvestigate = profile?.role === 'analyst' || profile?.role === 'manager' || profile?.role === 'admin';
  const canManage = profile?.role === 'manager' || profile?.role === 'admin';
  const isAssignee = profile?.id === incident.assigned_analyst_id;
  const displayStatus = workflowStatus ?? incident.status;
  const isClosedWorkflow = isClosedStatus(displayStatus) || incident.verified || incident.status === 'closed';

  const updateIncident = async (updates: Partial<Incident>, action: string, details: any) => {
    if (!profile || !incident) return;

    const payload = {
      ...updates,
      updated_at: new Date().toISOString(),
    };

    console.debug('[IncidentDetail] updateIncident payload', {
      incidentId: incident.id,
      action,
      payload,
    });

    const { data, error } = await supabase
      .from('incidents')
      .update(payload)
      .eq('id', incident.id)
      .select('*')
      .maybeSingle();

    console.debug('[IncidentDetail] updateIncident response', {
      incidentId: incident.id,
      action,
      data,
      error,
    });

    if (error) { toast('Update failed: ' + error.message, 'error'); return; }

    if (data) {
      setIncident(data as Incident);
    }

    await logAction(profile, action, 'incident', incident.id, details);
    toast('Incident updated successfully', 'success');
    await loadIncident();
  };

  const handleAssign = async () => {
    if (!selectedAnalyst || !profile || !incident) return;
    const analyst = profiles.find((p) => p.id === selectedAnalyst);
    await updateIncident({ assigned_analyst_id: selectedAnalyst, status: 'assigned' }, 'incident.assign', { analyst: analyst?.full_name });
    await createNotification(selectedAnalyst, 'New Incident Assigned', `You have been assigned to: ${incident.title}`, 'warning', incident.id);
    setAssignModalOpen(false);
    setSelectedAnalyst('');
  };

  const handleStartInvestigation = async () => {
    if (!profile) return;
    await updateIncident({ status: 'investigating' }, 'incident.investigate_start', {});
  };

  const handleAddNote = async () => {
    if (!newNote.trim() || !profile || !incident) return;
    setAddingNote(true);
    const { error } = await supabase.from('investigation_notes').insert({
      incident_id: incident.id,
      author_id: profile.id,
      note: newNote.trim(),
      ai_summary: noteSummary,
    });
    if (error) { toast('Failed to add note: ' + error.message, 'error'); setAddingNote(false); return; }
    await logAction(profile, 'note.add', 'incident', incident.id, { note_length: newNote.length });
    setNewNote('');
    setNoteSummary('');
    toast('Investigation note added', 'success');
    setAddingNote(false);
    loadIncident();
  };

  const handleSummarize = () => {
    if (newNote.length < 50) { toast('Note is too short to summarize', 'warning'); return; }
    setSummarizing(true);
    setTimeout(() => {
      const summary = generateSummary(newNote);
      setNoteSummary(summary);
      setSummarizing(false);
      toast('AI summary generated', 'success');
    }, 800);
  };

  const handleSuggestRootCause = () => {
    const evidenceTexts = evidence.map((e) => e.description || e.file_name);
    const noteTexts = notes.map((n) => n.note);
    const suggestion = suggestRootCause(incident.category, evidenceTexts, noteTexts);
    setSuggestedRootCause(suggestion);
  };

  const handleSaveRootCause = async () => {
    if (!rootCauseText.trim()) return;
    await updateIncident({ root_cause: rootCauseText.trim() }, 'incident.root_cause', {});
    setRootCauseModal(false);
  };

  const handleResolve = async () => {
    if (!resolutionText.trim() || !profile) return;
    const recs = getRecommendations(incident.category);
    setRecommendations(recs);
    await updateIncident({
      status: 'resolved',
      resolution: resolutionText.trim(),
    }, 'incident.resolve', { resolution: resolutionText });
    if (incident.reporter_id) {
      await createNotification(incident.reporter_id, 'Incident Resolved', `Your incident "${incident.title}" has been resolved.`, 'success', incident.id);
    }
    setResolutionModal(false);
  };

  const handleDownloadReport = () => {
    if (!incident) return;

    const reporterName = profiles.find((p) => p.id === incident.reporter_id)?.full_name ?? 'Unknown';
    const analystName = profiles.find((p) => p.id === incident.assigned_analyst_id)?.full_name ?? 'Unassigned';
    const doc = new jsPDF();

    doc.setFontSize(18);
    doc.text('Incident Closure Report', 14, 20);
    doc.setFontSize(11);
    doc.text(`Title: ${incident.title}`, 14, 35);
    doc.text(`ID: ${incident.id}`, 14, 43);
    doc.text(`Status: ${incident.status}`, 14, 51);
    doc.text(`Severity: ${incident.severity}`, 14, 59);
    doc.text(`Priority: ${incident.priority}`, 14, 67);
    doc.text(`Reporter: ${reporterName}`, 14, 75);
    doc.text(`Assigned Analyst: ${analystName}`, 14, 83);

    let y = 95;
    doc.setFontSize(12);
    doc.text('Description', 14, y);
    y += 8;
    doc.setFontSize(10);
    const descLines = doc.splitTextToSize(incident.description || 'No description provided.', 180);
    doc.text(descLines, 14, y);
    y += 16 + descLines.length * 5;

    doc.setFontSize(12);
    doc.text('Resolution', 14, y);
    y += 8;
    doc.setFontSize(10);
    const resolutionLines = doc.splitTextToSize(incident.resolution || 'No resolution recorded yet.', 180);
    doc.text(resolutionLines, 14, y);
    y += 16 + resolutionLines.length * 5;

    if (notes.length > 0) {
      doc.setFontSize(12);
      doc.text('Investigation Notes', 14, y);
      y += 8;
      doc.setFontSize(10);
      notes.slice(0, 6).forEach((note) => {
        const noteText = `${note.created_at ? format(new Date(note.created_at), 'MMM d, HH:mm') : ''} - ${note.note || note.ai_summary || 'No details'}`;
        const lines = doc.splitTextToSize(noteText, 180);
        doc.text(lines, 14, y);
        y += 8 + lines.length * 4;
        if (y > 270) {
          doc.addPage();
          y = 20;
        }
      });
    }

    doc.save(`incident-report-${incident.id}.pdf`);
    toast('PDF report downloaded', 'success');
  };

  const handleVerify = async () => {
    if (!profile || !incident) return;

    const verifiedAt = new Date().toISOString();
    setWorkflowStatus('verified');

    const basePayload = {
      status: 'closed' as const,
      verified: true,
      verified_by: profile.id,
      closed_at: verifiedAt,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase
      .from('incidents')
      .update(basePayload)
      .eq('id', incident.id);

    if (error) {
      const fallbackPayload = {
        status: 'closed' as const,
        verified: true,
        updated_at: new Date().toISOString(),
      };
      const { error: fallbackError } = await supabase
        .from('incidents')
        .update(fallbackPayload)
        .eq('id', incident.id);

      if (fallbackError) {
        setWorkflowStatus(null);
        toast('Verify failed: ' + fallbackError.message, 'error');
        return;
      }
    }

    await logAction(profile, 'incident.verify', 'incident', incident.id, {});

    if (incident.reporter_id) {
      await createNotification(incident.reporter_id, 'Incident Closed', `Your incident "${incident.title}" has been verified and closed.`, 'success', incident.id);
    }

    const refreshedIncident = await supabase
      .from('incidents')
      .select('*')
      .eq('id', incident.id)
      .maybeSingle();

    if (refreshedIncident.data) {
      setIncident(refreshedIncident.data as Incident);
    }

    setWorkflowStatus('closed');
    handleDownloadReport();
  };

  const handleClose = async () => {
    if (!profile) return;
    await updateIncident({ status: 'closed', closed_at: new Date().toISOString() }, 'incident.close', {});
    setCloseConfirm(false);
  };

  const handleFileUpload = async (files: FileList) => {
    if (!files.length || !profile || !incident) return;
    setUploadingFile(true);
    for (const file of Array.from(files)) {
      const fileExt = file.name.split('.').pop();
      const fileName = `${incident.id}/${Date.now()}-${file.name}`;
      const { error: uploadError } = await supabase.storage.from('evidence').upload(fileName, file);
      if (uploadError) {
        // If storage bucket doesn't exist, store metadata only
        const { error: dbError } = await supabase.from('evidence').insert({
          incident_id: incident.id,
          file_name: file.name,
          file_type: file.type || fileExt,
          file_size: file.size,
          uploaded_by: profile.id,
          description: '',
        });
        if (dbError) toast('Failed to log evidence: ' + dbError.message, 'error');
      } else {
        const { data: urlData } = supabase.storage.from('evidence').getPublicUrl(fileName);
        await supabase.from('evidence').insert({
          incident_id: incident.id,
          file_name: file.name,
          file_url: urlData.publicUrl,
          file_type: file.type || fileExt,
          file_size: file.size,
          uploaded_by: profile.id,
          description: '',
        });
      }
    }
    await logAction(profile, 'evidence.upload', 'incident', incident.id, { file_count: files.length });
    toast(`${files.length} file(s) uploaded as evidence`, 'success');
    setUploadingFile(false);
    loadIncident();
  };

  const handleDeleteEvidence = async (evidenceId: string) => {
    const { error } = await supabase.from('evidence').delete().eq('id', evidenceId);
    if (error) { toast('Failed to delete evidence', 'error'); return; }
    toast('Evidence deleted', 'success');
    loadIncident();
  };

  const handlePriorityChange = async (priority: IncidentPriority) => {
    await updateIncident({ priority }, 'incident.priority_change', { priority });
  };

  const handleSeverityChange = async (severity: IncidentSeverity) => {
    const newRisk = calculateRiskScore({
      category: incident.category,
      severity,
      affectedUsersCount: incident.affected_users_count,
      assetSensitivity: incident.asset_sensitivity,
      threatImpact: incident.threat_impact,
    });
    await updateIncident({ severity, risk_score: newRisk }, 'incident.severity_change', { severity, new_risk: newRisk });
  };

  const lifecycleSteps = [
    { status: 'reported', label: 'Reported' },
    { status: 'classified', label: 'AI Classified' },
    { status: 'assigned', label: 'Assigned' },
    { status: 'investigating', label: 'Investigating' },
    { status: 'resolved', label: 'Resolved' },
    { status: 'verified', label: 'Verified' },
    { status: 'closed', label: 'Closed' },
  ];
  const currentStepIndex = lifecycleSteps.findIndex((s) => s.status === displayStatus);
  const canVerifyAction = canManage && !isClosedWorkflow && (displayStatus as string) === 'resolved';

  return (
    <div>
      <button onClick={() => navigate('/incidents')} className="btn-ghost mb-4">
        <ArrowLeft className="h-4 w-4" /> Back to Incidents
      </button>

      {/* Header */}
      <GlassCard className="p-6 mb-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <StatusBadge status={displayStatus} />
              <SeverityBadge severity={incident.severity} />
              <PriorityBadge priority={incident.priority} />
              <RiskScoreBadge score={incident.risk_score} />
            </div>
            <h1 className="text-xl font-bold text-slate-100">{incident.title}</h1>
            <p className="mt-1 text-xs text-slate-500 font-mono">ID: {incident.id}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`badge ${profile?.role === 'manager' ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30' : profile?.role === 'analyst' ? 'bg-violet-500/15 text-violet-400 border border-violet-500/30' : profile?.role === 'admin' ? 'bg-red-500/15 text-red-400 border border-red-500/30' : 'bg-blue-500/15 text-blue-400 border border-blue-500/30'}`}>
              {profile?.role === 'manager' ? 'Incident Manager' : profile?.role === 'analyst' ? 'Security Analyst' : profile?.role === 'admin' ? 'Administrator' : 'Employee'}
            </span>
            {canManage && incident.status === 'classified' && (
              <button onClick={() => setAssignModalOpen(true)} className="btn-primary"><Users className="h-4 w-4" /> Assign Analyst</button>
            )}
            {canInvestigate && incident.status === 'assigned' && isAssignee && (
              <button onClick={handleStartInvestigation} className="btn-primary"><Microscope className="h-4 w-4" /> Start Investigation</button>
            )}
            {canInvestigate && (incident.status === 'investigating' || incident.status === 'assigned') && isAssignee && (
              <>
                <button onClick={() => { setRootCauseText(incident.root_cause || ''); setRootCauseModal(true); handleSuggestRootCause(); }} className="btn-secondary"><Lightbulb className="h-4 w-4" /> Root Cause</button>
                <button onClick={() => setResolutionModal(true)} className="btn-primary"><CheckCircle2 className="h-4 w-4" /> Resolve</button>
              </>
            )}
            {canVerifyAction && (
              <button onClick={handleVerify} className="btn-primary"><CheckCheck className="h-4 w-4" /> Verify & Close</button>
            )}
            {canManage && isClosedWorkflow && (
              <button onClick={handleDownloadReport} className="btn-secondary"><Download className="h-4 w-4" /> Download Report</button>
            )}
          </div>
          {profile?.role === 'employee' && incident.status !== 'closed' && (
            <p className="mt-3 text-xs text-slate-500">Your incident is being handled by the security team. You will be notified when it is resolved.</p>
          )}
          {profile?.role === 'employee' && incident.status === 'closed' && (
            <p className="mt-3 text-xs text-emerald-400">This incident has been resolved and closed.</p>
          )}
          {canInvestigate && !isAssignee && incident.assigned_analyst_id && incident.status !== 'closed' && (
            <p className="mt-3 text-xs text-slate-500">This incident is assigned to another analyst. You can view but not modify it.</p>
          )}
          {canInvestigate && !incident.assigned_analyst_id && incident.status === 'classified' && !canManage && (
            <p className="mt-3 text-xs text-slate-500">Waiting for a manager to assign an analyst to this incident.</p>
          )}
          {canManage && incident.status === 'investigating' && (
            <p className="mt-3 text-xs text-slate-500">Investigation in progress. The assigned analyst will resolve this incident.</p>
          )}
          {isClosedWorkflow && (
            <p className="mt-3 text-xs text-emerald-400">This incident has been verified and closed by the incident manager.</p>
          )}
        </div>

        {/* Lifecycle Progress */}
        <div className="mt-6 flex items-center gap-1 overflow-x-auto pb-2">
          {lifecycleSteps.map((step, i) => (
            <div key={step.status} className="flex items-center flex-shrink-0">
              <div className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs ${i <= currentStepIndex ? 'bg-blue-500/15 text-blue-300' : 'bg-slate-700/30 text-slate-500'}`}>
                <div className={`h-2 w-2 rounded-full ${i <= currentStepIndex ? 'bg-blue-400' : 'bg-slate-600'}`} />
                {step.label}
              </div>
              {i < lifecycleSteps.length - 1 && <div className={`h-px w-4 ${i < currentStepIndex ? 'bg-blue-500/40' : 'bg-slate-700'}`} />}
            </div>
          ))}
        </div>
      </GlassCard>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Main Column */}
        <div className="lg:col-span-2 space-y-6">
          {/* Description */}
          <GlassCard className="p-6">
            <h3 className="text-sm font-semibold text-slate-200 mb-3">Description</h3>
            <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">{incident.description}</p>
          </GlassCard>

          {/* AI Analysis */}
          {incident.ai_classification && (
            <GlassCard className="p-6">
              <div className="flex items-center gap-2 mb-4">
                <div className="rounded-lg bg-blue-500/15 p-2"><Sparkles className="h-5 w-5 text-blue-400" /></div>
                <h3 className="text-sm font-semibold text-slate-200">AI Classification</h3>
              </div>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div>
                  <p className="text-xs text-slate-500">Category</p>
                  <p className="text-sm font-medium text-slate-200 mt-1">{incident.ai_classification.category}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Severity</p>
                  <div className="mt-1"><SeverityBadge severity={incident.ai_classification.severity} /></div>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Confidence</p>
                  <p className="text-sm font-medium text-slate-200 mt-1">{Math.round((incident.ai_confidence || 0) * 100)}%</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Risk Score</p>
                  <p className="text-sm font-semibold text-slate-200 mt-1">{incident.risk_score}/100</p>
                </div>
              </div>
              <div className="mt-4 rounded-lg border border-slate-700/40 bg-slate-800/30 p-3">
                <p className="text-xs text-slate-500 mb-1">AI Reasoning</p>
                <p className="text-xs text-slate-300 leading-relaxed">{incident.ai_classification.reasoning}</p>
              </div>
            </GlassCard>
          )}

          {/* Investigation Notes */}
          <GlassCard className="p-6">
            <div className="flex items-center gap-2 mb-4">
              <FileWarning className="h-5 w-5 text-violet-400" />
              <h3 className="text-sm font-semibold text-slate-200">Investigation Notes ({notes.length})</h3>
            </div>

            {canInvestigate && (
              <div className="mb-4 space-y-3">
                <textarea
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  className="input-field min-h-[100px] resize-y"
                  placeholder="Add investigation notes, findings, or observations..."
                />
                <div className="flex items-center gap-2">
                  <button onClick={handleSummarize} disabled={summarizing || newNote.length < 50} className="btn-secondary">
                    {summarizing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                    AI Summarize
                  </button>
                  <button onClick={handleAddNote} disabled={addingNote || !newNote.trim()} className="btn-primary">
                    {addingNote ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    Add Note
                  </button>
                </div>
                {noteSummary && (
                  <div className="rounded-lg border border-blue-500/30 bg-blue-500/5 p-3">
                    <p className="text-xs text-blue-400 mb-1 flex items-center gap-1"><Sparkles className="h-3 w-3" /> AI Summary</p>
                    <p className="text-xs text-slate-300">{noteSummary}</p>
                  </div>
                )}
              </div>
            )}

            {notes.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">No investigation notes yet</p>
            ) : (
              <div className="space-y-3">
                {notes.map((note) => (
                  <div key={note.id} className="rounded-lg border border-slate-700/40 bg-slate-800/30 p-4">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-violet-500/15 text-xs font-semibold text-violet-400">
                          {(profiles.find(p => p.id === note.author_id)?.full_name ?? 'A').charAt(0)}
                        </div>
                        <div>
                          <p className="text-sm font-medium text-slate-200">{profiles.find(p => p.id === note.author_id)?.full_name ?? 'Analyst'}</p>
                          <p className="text-xs text-slate-500">{format(new Date(note.created_at), 'MMM d, yyyy HH:mm')}</p>
                        </div>
                      </div>
                    </div>
                    <p className="text-sm text-slate-300 whitespace-pre-wrap">{note.note}</p>
                    {note.ai_summary && (
                      <div className="mt-2 rounded-lg border border-blue-500/20 bg-blue-500/5 p-2">
                        <p className="text-xs text-blue-400 mb-0.5 flex items-center gap-1"><Sparkles className="h-3 w-3" /> AI Summary</p>
                        <p className="text-xs text-slate-400">{note.ai_summary}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </GlassCard>

          {/* Evidence */}
          <GlassCard className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <FileWarning className="h-5 w-5 text-amber-400" />
                <h3 className="text-sm font-semibold text-slate-200">Evidence ({evidence.length})</h3>
              </div>
              {canInvestigate && (
                <label className="btn-secondary cursor-pointer">
                  {uploadingFile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  Upload Evidence
                  <input type="file" multiple className="hidden" onChange={(e) => e.target.files && handleFileUpload(e.target.files)} />
                </label>
              )}
            </div>
            {evidence.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">No evidence uploaded yet</p>
            ) : (
              <div className="space-y-2">
                {evidence.map((ev) => (
                  <div key={ev.id} className="flex items-center justify-between rounded-lg border border-slate-700/40 bg-slate-800/30 p-3">
                    <div className="flex items-center gap-3">
                      <div className="rounded-lg bg-slate-700/40 p-2"><FileWarning className="h-4 w-4 text-slate-400" /></div>
                      <div>
                        <p className="text-sm font-medium text-slate-200">{ev.file_name}</p>
                        <p className="text-xs text-slate-500">{ev.file_type || 'Unknown'} · {(ev.file_size / 1024).toFixed(1)} KB</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {ev.file_url && <a href={ev.file_url} target="_blank" rel="noopener noreferrer" className="btn-ghost"><Link2 className="h-4 w-4" /></a>}
                      {canInvestigate && <button onClick={() => handleDeleteEvidence(ev.id)} className="btn-ghost text-red-400 hover:text-red-300"><Trash2 className="h-4 w-4" /></button>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </GlassCard>

          {isClosedWorkflow && (
            <GlassCard className="p-6">
              <div className="flex items-center gap-2 mb-4">
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                <h3 className="text-sm font-semibold text-slate-200">Closure Summary</h3>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-lg border border-slate-700/40 bg-slate-800/30 p-3">
                  <p className="text-xs text-slate-500">Verification Status</p>
                  <p className="mt-1 text-sm font-medium text-slate-200">{incident.verification_status === 'approved' ? 'Approved' : incident.verification_status || 'Pending'}</p>
                </div>
                <div className="rounded-lg border border-slate-700/40 bg-slate-800/30 p-3">
                  <p className="text-xs text-slate-500">Verified By</p>
                  <p className="mt-1 text-sm font-medium text-slate-200">{incident.verified_by_name || 'Pending'}</p>
                </div>
                <div className="rounded-lg border border-slate-700/40 bg-slate-800/30 p-3">
                  <p className="text-xs text-slate-500">Closed By</p>
                  <p className="mt-1 text-sm font-medium text-slate-200">{incident.closed_by_name || 'Pending'}</p>
                </div>
                <div className="rounded-lg border border-slate-700/40 bg-slate-800/30 p-3">
                  <p className="text-xs text-slate-500">Closure Time</p>
                  <p className="mt-1 text-sm font-medium text-slate-200">{incident.closed_at ? format(new Date(incident.closed_at), 'MMM d, yyyy HH:mm') : 'Pending'}</p>
                </div>
              </div>
            </GlassCard>
          )}

          {/* Root Cause & Resolution */}
          {(incident.root_cause || incident.resolution) && (
            <GlassCard className="p-6">
              {incident.root_cause && (
                <div className="mb-4">
                  <h3 className="text-sm font-semibold text-slate-200 mb-2 flex items-center gap-2"><Lightbulb className="h-4 w-4 text-amber-400" /> Root Cause Analysis</h3>
                  <p className="text-sm text-slate-300 leading-relaxed">{incident.root_cause}</p>
                </div>
              )}
              {incident.resolution && (
                <div>
                  <h3 className="text-sm font-semibold text-slate-200 mb-2 flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-400" /> Resolution</h3>
                  <p className="text-sm text-slate-300 leading-relaxed">{incident.resolution}</p>
                  {recommendations.length > 0 && (
                    <div className="mt-4 rounded-lg border border-blue-500/20 bg-blue-500/5 p-4">
                      <p className="text-xs text-blue-400 mb-2 flex items-center gap-1"><Sparkles className="h-3 w-3" /> AI Security Recommendations</p>
                      <ul className="space-y-1">
                        {recommendations.map((r, i) => <li key={i} className="text-xs text-slate-300 flex items-start gap-2"><CheckCircle2 className="h-3 w-3 mt-0.5 text-blue-400 flex-shrink-0" /> {r}</li>)}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </GlassCard>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Properties */}
          <GlassCard className="p-6">
            <h3 className="text-sm font-semibold text-slate-200 mb-4">Properties</h3>
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Reporter</span>
                <span className="text-slate-200">{profiles.find(p => p.id === incident.reporter_id)?.full_name ?? 'Unknown'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Analyst</span>
                <span className="text-slate-200">{incident.assigned_analyst_id ? profiles.find(p => p.id === incident.assigned_analyst_id)?.full_name ?? 'Unknown' : 'Unassigned'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Department</span>
                <span className="text-slate-200">{incident.department || '—'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Affected Users</span>
                <span className="text-slate-200">{incident.affected_users_count}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Asset Sensitivity</span>
                <span className="text-slate-200 capitalize">{incident.asset_sensitivity}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Threat Impact</span>
                <span className="text-slate-200 capitalize">{incident.threat_impact}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Created</span>
                <span className="text-slate-200 text-xs">{format(new Date(incident.created_at), 'MMM d, yyyy HH:mm')}</span>
              </div>
              {incident.sla_due_at && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">SLA Due</span>
                  <span className={`text-xs ${new Date(incident.sla_due_at) < new Date() && incident.status !== 'closed' ? 'text-red-400' : 'text-slate-200'}`}>
                    {format(new Date(incident.sla_due_at), 'MMM d, HH:mm')}
                  </span>
                </div>
              )}
            </div>

            {/* Editable fields for analysts/managers */}
            {canInvestigate && incident.status !== 'closed' && (
              <div className="mt-4 pt-4 border-t border-slate-700/40 space-y-3">
                <div>
                  <label className="text-xs text-slate-500 mb-1 block">Severity</label>
                  <select
                    value={incident.severity}
                    onChange={(e) => handleSeverityChange(e.target.value as IncidentSeverity)}
                    className="select-field text-xs py-2"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-slate-500 mb-1 block">Priority</label>
                  <select
                    value={incident.priority}
                    onChange={(e) => handlePriorityChange(e.target.value as IncidentPriority)}
                    className="select-field text-xs py-2"
                  >
                    <option value="low">Low</option>
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
              </div>
            )}
          </GlassCard>

          {/* Audit Timeline */}
          <GlassCard className="p-6">
            <div className="flex items-center gap-2 mb-4">
              <History className="h-5 w-5 text-slate-400" />
              <h3 className="text-sm font-semibold text-slate-200">Activity Timeline</h3>
            </div>
            {auditLogs.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No activity recorded</p>
            ) : (
              <div className="space-y-3">
                {auditLogs.slice(0, 10).map((log) => (
                  <div key={log.id} className="flex items-start gap-3">
                    <div className="mt-1 h-2 w-2 rounded-full bg-blue-500 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-slate-300">{log.action.replace(/\./g, ' ')}</p>
                      <p className="text-xs text-slate-500">{log.user_name} · {format(new Date(log.created_at), 'MMM d, HH:mm')}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </GlassCard>
        </div>
      </div>

      {/* Assign Modal */}
      <Modal open={assignModalOpen} onClose={() => setAssignModalOpen(false)} title="Assign Security Analyst">
        <p className="text-sm text-slate-400 mb-4">Select an analyst to investigate this incident:</p>
        <select value={selectedAnalyst} onChange={(e) => setSelectedAnalyst(e.target.value)} className="select-field mb-4">
          <option value="">Select analyst...</option>
          {profiles.filter((p) => p.role === 'analyst').map((p) => (
            <option key={p.id} value={p.id}>{p.full_name} ({p.title || 'Analyst'})</option>
          ))}
        </select>
        <div className="flex justify-end gap-3">
          <button onClick={() => setAssignModalOpen(false)} className="btn-secondary">Cancel</button>
          <button onClick={handleAssign} disabled={!selectedAnalyst} className="btn-primary"><Users className="h-4 w-4" /> Assign</button>
        </div>
      </Modal>

      {/* Root Cause Modal */}
      <Modal open={rootCauseModal} onClose={() => setRootCauseModal(false)} title="Root Cause Analysis" size="lg">
        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-medium text-slate-400">Root Cause Description</label>
              <button onClick={handleSuggestRootCause} className="btn-ghost text-xs"><Sparkles className="h-3 w-3" /> AI Suggest</button>
            </div>
            <textarea
              value={rootCauseText}
              onChange={(e) => setRootCauseText(e.target.value)}
              className="input-field min-h-[120px] resize-y"
              placeholder="Describe the root cause of this incident..."
            />
          </div>
          {suggestedRootCause && (
            <div className="rounded-lg border border-blue-500/30 bg-blue-500/5 p-4">
              <p className="text-xs text-blue-400 mb-1 flex items-center gap-1"><Sparkles className="h-3 w-3" /> AI Suggested Root Cause</p>
              <p className="text-sm text-slate-300">{suggestedRootCause}</p>
              <button onClick={() => setRootCauseText(suggestedRootCause)} className="mt-2 text-xs text-blue-400 hover:text-blue-300">Use this suggestion</button>
            </div>
          )}
          <div className="flex justify-end gap-3">
            <button onClick={() => setRootCauseModal(false)} className="btn-secondary">Cancel</button>
            <button onClick={handleSaveRootCause} disabled={!rootCauseText.trim()} className="btn-primary">Save Root Cause</button>
          </div>
        </div>
      </Modal>

      {/* Resolution Modal */}
      <Modal open={resolutionModal} onClose={() => setResolutionModal(false)} title="Resolve Incident" size="lg">
        <div className="space-y-4">
          <div>
            <label className="text-xs font-medium text-slate-400 mb-2 block">Resolution Summary</label>
            <textarea
              value={resolutionText}
              onChange={(e) => setResolutionText(e.target.value)}
              className="input-field min-h-[120px] resize-y"
              placeholder="Describe how the incident was resolved, what actions were taken, and the final outcome..."
            />
          </div>
          <div className="rounded-lg border border-slate-700/40 bg-slate-800/30 p-3">
            <p className="text-xs text-slate-500 mb-1">AI will generate security recommendations after resolution based on the incident category ({incident.category}).</p>
          </div>
          <div className="flex justify-end gap-3">
            <button onClick={() => setResolutionModal(false)} className="btn-secondary">Cancel</button>
            <button onClick={handleResolve} disabled={!resolutionText.trim()} className="btn-primary"><CheckCircle2 className="h-4 w-4" /> Resolve Incident</button>
          </div>
        </div>
      </Modal>

      {/* Close Confirm */}
      <ConfirmDialog
        open={closeConfirm}
        onClose={() => setCloseConfirm(false)}
        onConfirm={handleClose}
        title="Close Incident"
        message="Once closed, the incident cannot be reopened. Are you sure you want to close this incident?"
        confirmLabel="Close Incident"
        danger
      />
    </div>
  );
}
