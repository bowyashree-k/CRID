export type UserRole = 'employee' | 'analyst' | 'manager' | 'admin';

export type IncidentSeverity = 'low' | 'medium' | 'high' | 'critical';
export type IncidentStatus =
  | 'reported'
  | 'classified'
  | 'reviewing'
  | 'assigned'
  | 'investigating'
  | 'pending_verification'
  | 'resolved'
  | 'verified'
  | 'closed'
  | 'reopened';
export type IncidentPriority = 'low' | 'normal' | 'high' | 'urgent';
export type AssetSensitivity = 'public' | 'internal' | 'confidential' | 'restricted';
export type ThreatImpact = 'minor' | 'moderate' | 'major' | 'severe';

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  department_id: string | null;
  title: string;
  avatar_url: string;
  phone: string;
  created_at: string;
  updated_at: string;
}

export interface Department {
  id: string;
  name: string;
  description: string;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  description: string;
  default_severity: IncidentSeverity;
  created_at: string;
}

export interface AIClassification {
  category: string;
  severity: IncidentSeverity;
  confidence: number;
  reasoning: string;
}

export interface Incident {
  id: string;
  title: string;
  description: string;
  category: string;
  severity: IncidentSeverity;
  status: IncidentStatus;
  priority: IncidentPriority;
  risk_score: number;
  reporter_id: string | null;
  assigned_analyst_id: string | null;
  assigned_manager_id: string | null;
  assigned_manager_name: string;
  assigned_analyst_name: string;
  assignment_time: string | null;
  assignment_notes: string;
  deadline: string | null;
  verification_status: 'pending' | 'approved' | 'rejected' | 'none';
  approval_date: string | null;
  reopened_at: string | null;
  investigation_started_at: string | null;
  submitted_at: string | null;
  resolution_submitted_at: string | null;
  investigation_checklist: string[];
  department: string;
  affected_users_count: number;
  asset_sensitivity: AssetSensitivity;
  threat_impact: ThreatImpact;
  ai_classification: AIClassification | null;
  ai_confidence: number;
  duplicate_of_id: string | null;
  root_cause: string;
  resolution: string;
  resolution_notes: string;
  verified: boolean;
  verified_by: string | null;
  verified_by_name: string;
  verified_at: string | null;
  verification_date: string | null;
  verification_notes: string;
  closed_by: string | null;
  closed_by_name: string;
  closed_at: string | null;
  sla_due_at: string | null;
  created_at: string;
  updated_at: string;
  reporter?: Profile;
  assigned_analyst?: Profile;
  evidence?: Evidence[];
  notes?: InvestigationNote[];
}

export interface Evidence {
  id: string;
  incident_id: string;
  file_name: string;
  file_url: string;
  file_type: string;
  file_size: number;
  uploaded_by: string | null;
  description: string;
  created_at: string;
}

export interface InvestigationNote {
  id: string;
  incident_id: string;
  author_id: string | null;
  note: string;
  ai_summary: string;
  created_at: string;
  author?: Profile;
}

export interface AuditLog {
  id: string;
  user_id: string | null;
  user_name: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'success' | 'error';
  read: boolean;
  incident_id: string | null;
  created_at: string;
}

export interface KnowledgeArticle {
  id: string;
  title: string;
  category: string;
  content: string;
  tags: string[];
  author_id: string | null;
  incident_id: string | null;
  created_at: string;
  updated_at: string;
}
