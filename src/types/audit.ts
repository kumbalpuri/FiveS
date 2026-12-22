export type ZoneId = 'MF1' | 'MF2' | 'MF3' | 'MACH';

export type ShiftCode = 'A' | 'B' | 'C';

export type AuditTiming = 'Shift-Start' | 'Shift-End' | 'Mid-Shift Spot';

export type AuditType = 'PLANNED' | 'RANDOM';

export type AuditFrequency = 'Shift-Wise' | 'Daily' | 'Weekly' | 'Bi-Weekly';

export type ZoneStatus = 'GREEN' | 'AMBER' | 'RED' | 'PENDING';

export type PlantRole =
  | 'COORDINATOR_5S'
  | 'MF_MANAGER'
  | 'SHIFT_SUPERVISOR'
  | 'TEAM_LEADER'
  | 'AUDITOR_INITIATOR'
  | 'PLANT_HEAD';

export interface PlantUser {
  name: string;
  role: PlantRole;
  roleLabel: string;
  zoneId?: ZoneId;
  shift?: ShiftCode;
}

export type FiveSCategory =
  | 'CRITICAL_GATE'
  | 'SORT'
  | 'SET_IN_ORDER'
  | 'SHINE'
  | 'STANDARDIZE'
  | 'SUSTAIN';

export interface SubLineConfig {
  id: string;
  code: string;
  name: string;
  zoneId: ZoneId;
  defaultOwner: string;
  mapRect: { x: number; y: number; w: number; h: number };
}

export interface ZoneConfig {
  id: ZoneId;
  shortName: string;
  name: string;
  lines: string;
  mfManager: string;
  shiftTeamLeaders: Record<ShiftCode, string>;
  subLines: SubLineConfig[];
  isEsdZone: boolean;
  goldenStandardPhoto: string;
  goldenStandardCaption: string;
  goldenStandardCues: string[];
  criticalGateTitle: string;
  criticalGateQuestion: string;
  criticalFailureBanner: string;
  mandatoryOverviewLabel: string;
  owners: string[];
}

export interface FiveSChecklistItem {
  category: Exclude<FiveSCategory, 'CRITICAL_GATE'>;
  number: number;
  title: string;
  japanese: string;
  defaultPrompt: string;
}

export interface CapturedPhoto {
  id: string;
  dataUrl: string;
  zoneId: ZoneId;
  shift: ShiftCode;
  auditorName: string;
  capturedAt: string; // ISO timestamp
  displayTimestamp: string;
  label: string;
  captureMethod: 'WEBRTC_LIVE' | 'MOBILE_CAMERA' | 'DEMO_LENS';
}

export interface AuditItemScore {
  category: Exclude<FiveSCategory, 'CRITICAL_GATE'>;
  score: number; // 1 to 5
  photoId?: string;
  note?: string;
}

export interface PlannedAuditSchedule {
  id: string;
  zoneId: ZoneId;
  subLineCode: string;
  responsibleAuditor: string;
  frequency: AuditFrequency;
  shift: ShiftCode;
  dueDate: string; // YYYY-MM-DD
  dueTime: string; // HH:MM
  completedCountThisMonth: number;
  plannedCountThisMonth: number;
  lastCompletedAt?: string;
  lastAuditId?: string;
  status: 'COMPLETED' | 'DUE_TODAY' | 'OVERDUE' | 'UPCOMING';
}

export interface AuditRecord {
  id: string;
  date: string; // YYYY-MM-DD
  zoneId: ZoneId;
  subLineCode: string;
  auditType: AuditType;
  plannedScheduleId?: string;
  shift: ShiftCode;
  timing: AuditTiming;
  auditorName: string; // Planned Auditor or Random Audit Initiator
  responsiblePerson: string; // Minifactory Team Leader for that shift
  verifierName: string; // Shift Supervisor of that shift
  mfManagerName: string; // Minifactory Manager (escalation owner)
  submittedAt: string; // ISO timestamp
  overviewPhotoId: string;
  criticalGatePassed: boolean;
  criticalGatePhotoId?: string;
  criticalGateNote?: string;
  items: AuditItemScore[];
  rawScorePct: number; // 0-100
  effectiveScorePct: number; // raw minus any Gemba mismatch deductions
  gembaOverrideIds: string[];
  status: ZoneStatus;
}

/**
 * Closed-Loop Plant Governance Lifecycle:
 * 1. OPEN_PENDING_CLOSURE: Auditor (Planned) / Initiator (Random) raises finding w/ Before photo -> Assigned to Minifactory Team Leader for that shift
 * 2. PENDING_VERIFICATION: Team Leader uploads After photo -> Shift Supervisor (Verifier) verifies closure within the shift
 * 3. ESCALATED_TO_MANAGER: Not closed in shift -> Shift Supervisor escalates to Minifactory Manager & 5S Coordinator (App Owner)
 * 4. VERIFIED_CLOSED: Verified closed by Shift Supervisor (in shift) or 5S Coordinator confirming Minifactory Manager closure
 */
export type CapaWorkflowStatus =
  | 'OPEN_PENDING_CLOSURE'
  | 'PENDING_VERIFICATION'
  | 'ESCALATED_TO_MANAGER'
  | 'VERIFIED_CLOSED';

export type CapaSource = 'AUDIT_DEVIATION' | 'CRITICAL_GATE' | 'GEMBA_OVERRIDE' | 'RANDOM_SPOT';

export type TatBand = 'EXPRESS' | 'ON_TIME' | 'DELAYED' | 'CRITICAL_BREACH' | 'IN_PROGRESS' | 'ESCALATED';

export interface CapaTicket {
  id: string;
  date: string; // YYYY-MM-DD
  zoneId: ZoneId;
  subLineCode: string;
  auditType: AuditType;
  shift: ShiftCode;
  auditId?: string;
  source: CapaSource;
  category: FiveSCategory;
  categoryLabel: string;
  scoreGiven?: number;
  description: string;
  initiatorName: string; // Auditor (Planned) or Initiator (Random)
  assignedOwner: string; // Minifactory Team Leader for that shift
  verifierName: string; // Shift Supervisor of that shift
  mfManagerName: string; // Minifactory Manager
  coordinatorName: string; // 5S Coordinator (App Owner)
  targetTatHours: number; // Within-shift SLA (e.g. 2h Critical, 4h Urgent, 8h Shift End)
  targetClosureTime: string; // ISO timestamp
  createdAt: string; // ISO timestamp
  beforePhotoId: string;
  status: CapaWorkflowStatus;
  afterPhotoId?: string;
  afterSubmittedAt?: string; // When TL/MF Manager uploaded After photo (stops TAT clock)
  closedBy?: string;
  closureNotes?: string;
  verifiedAt?: string;
  verifiedBy?: string; // Shift Supervisor or 5S Coordinator
  verificationNotes?: string;
  escalatedAt?: string;
  escalatedBy?: string; // Shift Supervisor who escalated
  escalationReason?: string;
  reworkCount: number;
}

export interface GembaOverrideRecord {
  id: string;
  date: string; // YYYY-MM-DD
  zoneId: ZoneId;
  subLineCode?: string;
  shift: ShiftCode;
  auditId: string;
  supervisorName: string;
  plantHeadName: string;
  outcome: 'CONFIRMED' | 'MISMATCH_PENALTY';
  categoryFlagged?: FiveSCategory;
  pointsDeducted: number; // 0 or 20
  counterPhotoId: string;
  remarks: string;
  createdAt: string;
  linkedCapaId?: string;
}

export type CustomChecklistPrompts = Record<ZoneId, Record<Exclude<FiveSCategory, 'CRITICAL_GATE'>, string>>;

export interface TatMetrics {
  actualMinutes: number;
  targetMinutes: number;
  formattedActual: string;
  formattedTarget: string;
  isOverdue: boolean;
  ratio: number; // actual / target
  band: TatBand;
  tatMark: number; // 0 - 100 score based on TAT performance, escalation & rework
  markDelta: number; // +2, 0, -5, -10 bonus/penalty
}
