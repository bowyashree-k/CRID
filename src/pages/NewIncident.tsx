import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  FilePlus, Sparkles, Loader2,
  Copy, ArrowRight, Info,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useIncidents, useDepartments } from '../hooks/useData';
import { classifyIncident, calculateRiskScore, detectDuplicates } from '../services/aiService';
import { logAction, createNotification } from '../services/auditService';
import { GlassCard, PageHeader, SeverityBadge } from '../components/ui';
import { AssetSensitivity, ThreatImpact } from '../types';
import { supabase } from '../lib/supabase';

export function NewIncident() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { incidents, reload } = useIncidents();
  const { departments } = useDepartments();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [department, setDepartment] = useState('');
  const [affectedUsersCount, setAffectedUsersCount] = useState(1);
  const [assetSensitivity, setAssetSensitivity] = useState<AssetSensitivity>('internal');
  const [threatImpact, setThreatImpact] = useState<ThreatImpact>('moderate');
  const [submitting, setSubmitting] = useState(false);

  const aiResult = useMemo(() => {
    if (title.length < 5 && description.length < 20) return null;
    return classifyIncident(title, description);
  }, [title, description]);

  const duplicates = useMemo(() => {
    if (description.length < 30) return [];
    return detectDuplicates(description, incidents);
  }, [description, incidents]);

  const riskScore = useMemo(() => {
    if (!aiResult) return 0;
    return calculateRiskScore({
      category: aiResult.category,
      severity: aiResult.severity,
      affectedUsersCount,
      assetSensitivity,
      threatImpact,
    });
  }, [aiResult, affectedUsersCount, assetSensitivity, threatImpact]);

  const handleSubmit = async () => {
    if (!profile) return;
    if (title.trim().length < 5) { toast('Please provide a descriptive title', 'error'); return; }
    if (description.trim().length < 20) { toast('Please provide a detailed description', 'error'); return; }

    setSubmitting(true);
    const classification = aiResult ?? classifyIncident(title, description);

    const slaHours = classification.severity === 'critical' ? 4 : classification.severity === 'high' ? 8 : classification.severity === 'medium' ? 24 : 48;
    const slaDueAt = new Date(Date.now() + slaHours * 60 * 60 * 1000).toISOString();

    const { data, error } = await supabase.from('incidents').insert({
      title: title.trim(),
      description: description.trim(),
      category: classification.category,
      severity: classification.severity,
      status: 'classified',
      risk_score: riskScore,
      reporter_id: profile.id,
      department: department || 'Unknown',
      affected_users_count: affectedUsersCount,
      asset_sensitivity: assetSensitivity,
      threat_impact: threatImpact,
      ai_classification: classification,
      ai_confidence: classification.confidence,
      sla_due_at: slaDueAt,
    }).select().single();

    if (error) {
      toast('Failed to create incident: ' + error.message, 'error');
      setSubmitting(false);
      return;
    }

    await logAction(profile, 'incident.create', 'incident', data.id, { title, category: classification.category });

    // Notify all managers
    const { data: managers } = await supabase.from('profiles').select('id').eq('role', 'manager');
    if (managers) {
      await Promise.all(managers.map((m) =>
        createNotification(m.id, 'New Incident Reported', `${title} - ${classification.category} (Risk: ${riskScore})`, 'warning', data.id)
      ));
    }

    toast('Incident reported successfully!', 'success');
    reload();
    navigate(`/incidents/${data.id}`);
  };

  return (
    <div>
      <PageHeader title="Report Incident" subtitle="Report a cybersecurity incident with AI-assisted classification" />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <GlassCard className="p-6">
            <h3 className="text-sm font-semibold text-slate-200 mb-4">Incident Details</h3>
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-400">Title *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="input-field"
                  placeholder="e.g., Suspicious email requesting credentials"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-400">Description *</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="input-field min-h-[160px] resize-y"
                  placeholder="Describe what happened in detail. When did you notice it? What did you see? Were there any links, attachments, or unusual behavior?"
                />
                <p className="mt-1 text-xs text-slate-500">{description.length} characters · Minimum 20 required</p>
              </div>
            </div>
          </GlassCard>

          <GlassCard className="p-6">
            <h3 className="text-sm font-semibold text-slate-200 mb-4">Impact Assessment</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-400">Department</label>
                <select value={department} onChange={(e) => setDepartment(e.target.value)} className="select-field">
                  <option value="">Select department</option>
                  {departments.map((d) => <option key={d.id} value={d.name}>{d.name}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-400">Affected Users</label>
                <input
                  type="number"
                  min={1}
                  value={affectedUsersCount}
                  onChange={(e) => setAffectedUsersCount(Math.max(1, parseInt(e.target.value) || 1))}
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-400">Asset Sensitivity</label>
                <select value={assetSensitivity} onChange={(e) => setAssetSensitivity(e.target.value as AssetSensitivity)} className="select-field">
                  <option value="public">Public</option>
                  <option value="internal">Internal</option>
                  <option value="confidential">Confidential</option>
                  <option value="restricted">Restricted</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-400">Threat Impact</label>
                <select value={threatImpact} onChange={(e) => setThreatImpact(e.target.value as ThreatImpact)} className="select-field">
                  <option value="minor">Minor</option>
                  <option value="moderate">Moderate</option>
                  <option value="major">Major</option>
                  <option value="severe">Severe</option>
                </select>
              </div>
            </div>
          </GlassCard>

          {duplicates.length > 0 && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              <GlassCard className="border-amber-500/30 bg-amber-500/5 p-6">
                <div className="flex items-center gap-2 mb-3">
                  <Copy className="h-5 w-5 text-amber-400" />
                  <h3 className="text-sm font-semibold text-amber-300">Possible Duplicate Incidents Detected</h3>
                </div>
                <p className="text-xs text-slate-400 mb-3">AI detected similar incidents. Consider reviewing these before submitting:</p>
                <div className="space-y-2">
                  {duplicates.map((dup) => (
                    <div
                      key={dup.id}
                      onClick={() => navigate(`/incidents/${dup.id}`)}
                      className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-700/40 bg-slate-800/30 p-3 hover:border-amber-500/40"
                    >
                      <div>
                        <p className="text-sm font-medium text-slate-200">{dup.title}</p>
                        <p className="text-xs text-slate-500">{dup.category} · {dup.status}</p>
                      </div>
                      <ArrowRight className="h-4 w-4 text-slate-500" />
                    </div>
                  ))}
                </div>
              </GlassCard>
            </motion.div>
          )}
        </div>

        {/* AI Sidebar */}
        <div className="space-y-4">
          <GlassCard className="p-6">
            <div className="flex items-center gap-2 mb-4">
              <div className="rounded-lg bg-blue-500/15 p-2">
                <Sparkles className="h-5 w-5 text-blue-400" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-200">AI Analysis</h3>
                <p className="text-xs text-slate-500">Real-time classification</p>
              </div>
            </div>

            {aiResult ? (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
                <div>
                  <p className="text-xs text-slate-500 mb-1">Predicted Category</p>
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-blue-500/10 px-3 py-1.5 text-sm font-medium text-blue-300">{aiResult.category}</span>
                  </div>
                </div>

                <div>
                  <p className="text-xs text-slate-500 mb-1">Predicted Severity</p>
                  <SeverityBadge severity={aiResult.severity} />
                </div>

                <div>
                  <p className="text-xs text-slate-500 mb-1">Confidence Score</p>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-2 overflow-hidden rounded-full bg-slate-700/40">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-500 transition-all"
                        style={{ width: `${aiResult.confidence * 100}%` }}
                      />
                    </div>
                    <span className="text-sm font-medium text-slate-300">{Math.round(aiResult.confidence * 100)}%</span>
                  </div>
                </div>

                <div>
                  <p className="text-xs text-slate-500 mb-1">Risk Score</p>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-2 overflow-hidden rounded-full bg-slate-700/40">
                      <div
                        className={`h-full rounded-full transition-all ${
                          riskScore >= 75 ? 'bg-red-500' : riskScore >= 50 ? 'bg-orange-500' : riskScore >= 25 ? 'bg-amber-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${riskScore}%` }}
                      />
                    </div>
                    <span className="text-sm font-semibold text-slate-200">{riskScore}/100</span>
                  </div>
                </div>

                <div className="rounded-lg border border-slate-700/40 bg-slate-800/30 p-3">
                  <p className="text-xs text-slate-500 mb-1 flex items-center gap-1"><Info className="h-3 w-3" /> AI Reasoning</p>
                  <p className="text-xs text-slate-300 leading-relaxed">{aiResult.reasoning}</p>
                </div>
              </motion.div>
            ) : (
              <div className="py-8 text-center">
                <Sparkles className="mx-auto h-8 w-8 text-slate-600" />
                <p className="mt-2 text-xs text-slate-500">Start typing to see AI analysis</p>
              </div>
            )}
          </GlassCard>

          <button
            onClick={handleSubmit}
            disabled={submitting || title.length < 5 || description.length < 20}
            className="btn-primary w-full"
          >
            {submitting ? <><Loader2 className="h-4 w-4 animate-spin" /> Submitting...</> : <><FilePlus className="h-4 w-4" /> Submit Incident</>}
          </button>
        </div>
      </div>
    </div>
  );
}
