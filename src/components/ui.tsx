import { ReactNode } from 'react';
import { AlertTriangle, Shield, ShieldAlert, ShieldCheck, Activity, Clock, CheckCircle2, FileWarning } from 'lucide-react';
import { IncidentSeverity, IncidentStatus, IncidentPriority } from '../types';

export function GlassCard({ children, className = '', hover = false }: { children: ReactNode; className?: string; hover?: boolean }) {
  return (
    <div className={`${hover ? 'glass-card-hover' : 'glass-card'} ${className}`}>
      {children}
    </div>
  );
}

interface KPICardProps {
  label: string;
  value: string | number;
  icon: ReactNode;
  trend?: string;
  trendUp?: boolean;
  accent?: 'blue' | 'red' | 'amber' | 'emerald' | 'violet';
}

const accentColors = {
  blue: 'text-blue-400 bg-blue-500/10',
  red: 'text-red-400 bg-red-500/10',
  amber: 'text-amber-400 bg-amber-500/10',
  emerald: 'text-emerald-400 bg-emerald-500/10',
  violet: 'text-violet-400 bg-violet-500/10',
};

export function KPICard({ label, value, icon, trend, trendUp, accent = 'blue' }: KPICardProps) {
  return (
    <div className="kpi-card">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{label}</p>
          <p className="mt-2 text-3xl font-bold text-slate-100">{value}</p>
          {trend && (
            <p className={`mt-1 text-xs font-medium ${trendUp ? 'text-emerald-400' : 'text-red-400'}`}>
              {trend}
            </p>
          )}
        </div>
        <div className={`rounded-xl p-3 ${accentColors[accent]}`}>
          {icon}
        </div>
      </div>
    </div>
  );
}

const severityConfig = {
  critical: { label: 'Critical', className: 'bg-red-500/15 text-red-400 border border-red-500/30', icon: ShieldAlert },
  high: { label: 'High', className: 'bg-orange-500/15 text-orange-400 border border-orange-500/30', icon: ShieldAlert },
  medium: { label: 'Medium', className: 'bg-amber-500/15 text-amber-400 border border-amber-500/30', icon: Shield },
  low: { label: 'Low', className: 'bg-blue-500/15 text-blue-400 border border-blue-500/30', icon: ShieldCheck },
};

export function SeverityBadge({ severity }: { severity: IncidentSeverity }) {
  const config = severityConfig[severity] ?? severityConfig.medium;
  const Icon = config.icon;
  return (
    <span className={`badge ${config.className}`}>
      <Icon className="h-3 w-3" />
      {config.label}
    </span>
  );
}

const statusConfig: Record<IncidentStatus, { label: string; className: string; dot: string }> = {
  reported: { label: 'Reported', className: 'bg-slate-500/15 text-slate-300 border border-slate-500/30', dot: 'bg-slate-400' },
  classified: { label: 'Classified', className: 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/30', dot: 'bg-indigo-400' },
  reviewing: { label: 'Reviewing', className: 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30', dot: 'bg-cyan-400' },
  assigned: { label: 'Assigned', className: 'bg-blue-500/15 text-blue-300 border border-blue-500/30', dot: 'bg-blue-400' },
  investigating: { label: 'Investigating', className: 'bg-violet-500/15 text-violet-300 border border-violet-500/30', dot: 'bg-violet-400' },
  pending_verification: { label: 'Pending Verification', className: 'bg-amber-500/15 text-amber-300 border border-amber-500/30', dot: 'bg-amber-400' },
  resolved: { label: 'Resolved', className: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30', dot: 'bg-emerald-400' },
  verified: { label: 'Verified', className: 'bg-teal-500/15 text-teal-300 border border-teal-500/30', dot: 'bg-teal-400' },
  closed: { label: 'Closed', className: 'bg-slate-600/15 text-slate-400 border border-slate-600/30', dot: 'bg-slate-500' },
  reopened: { label: 'Reopened', className: 'bg-rose-500/15 text-rose-300 border border-rose-500/30', dot: 'bg-rose-400' },
};

export function StatusBadge({ status }: { status: IncidentStatus }) {
  const config = statusConfig[status] ?? statusConfig.reported;
  return (
    <span className={`badge ${config.className}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${config.dot}`} />
      {config.label}
    </span>
  );
}

const priorityConfig: Record<IncidentPriority, { label: string; className: string }> = {
  urgent: { label: 'Urgent', className: 'bg-red-500/15 text-red-400 border border-red-500/30' },
  high: { label: 'High', className: 'bg-orange-500/15 text-orange-400 border border-orange-500/30' },
  normal: { label: 'Normal', className: 'bg-blue-500/15 text-blue-400 border border-blue-500/30' },
  low: { label: 'Low', className: 'bg-slate-500/15 text-slate-400 border border-slate-500/30' },
};

export function PriorityBadge({ priority }: { priority: IncidentPriority }) {
  const config = priorityConfig[priority] ?? priorityConfig.normal;
  return <span className={`badge ${config.className}`}>{config.label}</span>;
}

export function RiskScoreBadge({ score }: { score: number }) {
  let color = 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30';
  if (score >= 75) color = 'bg-red-500/15 text-red-400 border border-red-500/30';
  else if (score >= 50) color = 'bg-orange-500/15 text-orange-400 border border-orange-500/30';
  else if (score >= 25) color = 'bg-amber-500/15 text-amber-400 border border-amber-500/30';
  return (
    <span className={`badge ${color}`}>
      <Activity className="h-3 w-3" />
      Risk: {score}
    </span>
  );
}

export function SkeletonCard() {
  return (
    <div className="glass-card p-5">
      <div className="skeleton h-4 w-24 rounded" />
      <div className="skeleton mt-3 h-8 w-16 rounded" />
    </div>
  );
}

export function SkeletonRow() {
  return (
    <div className="flex items-center gap-4 py-3.5 px-4">
      <div className="skeleton h-4 w-32 rounded" />
      <div className="skeleton h-4 w-20 rounded" />
      <div className="skeleton h-4 w-24 rounded" />
      <div className="skeleton h-4 w-16 rounded" />
      <div className="skeleton h-4 w-20 rounded" />
    </div>
  );
}

export function EmptyState({ icon, title, message, action }: { icon: ReactNode; title: string; message: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="rounded-2xl bg-slate-700/30 p-6 text-slate-500">{icon}</div>
      <h3 className="mt-4 text-lg font-semibold text-slate-300">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-slate-500">{message}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-400">{subtitle}</p>}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}

export function StatPill({ icon, label, value, color = 'blue' }: { icon: ReactNode; label: string; value: string | number; color?: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-slate-700/50 bg-slate-800/40 px-3 py-2">
      <span className={`text-${color}-400`}>{icon}</span>
      <span className="text-xs text-slate-400">{label}</span>
      <span className="text-sm font-semibold text-slate-200">{value}</span>
    </div>
  );
}

export { AlertTriangle, Clock, CheckCircle2, FileWarning };
