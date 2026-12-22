import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Lock,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  AuditItemScore,
  AuditRecord,
  AuditTiming,
  AuditType,
  CapaTicket,
  CapturedPhoto,
  CustomChecklistPrompts,
  FiveSCategory,
  PlannedAuditSchedule,
  ShiftCode,
  ZoneId,
} from '../types/audit';
import {
  computeZoneStatus,
  COORDINATOR_5S_OWNER,
  FIVE_S_CHECKLIST,
  getCategoryLabel,
  getCurrentShift,
  getMinifactoryManager,
  getShiftSupervisor,
  getShiftTeamLeader,
  getTargetTatHoursForIssue,
  PLANT_PERSONNEL,
  PRODUCTION_ZONES,
  ZONE_MAP,
} from '../data/zones';
import { LiveCameraCapture } from './LiveCameraCapture';

interface ItemDraft {
  score: number | null;
  beforePhoto: CapturedPhoto | null;
  problemDescription: string;
  assignedOwner: string;
  targetTatHours: number;
}

interface AuditWizardProps {
  initialZoneId: ZoneId;
  initialSubLineCode?: string;
  initialAuditType?: AuditType;
  linkedSchedule?: PlannedAuditSchedule | null;
  activePerson: string;
  selectedDate: string;
  customPrompts: CustomChecklistPrompts;
  onSubmitAudit: (
    audit: AuditRecord,
    generatedCapas: CapaTicket[],
    capturedPhotos: CapturedPhoto[]
  ) => void;
  onSubmitQuickSpotIssue: (ticket: CapaTicket, photo: CapturedPhoto) => void;
  onInspectPhoto: (src: string, title: string, subtitle?: string) => void;
}

function addHoursIso(hours: number): string {
  return new Date(Date.now() + hours * 3600 * 1000).toISOString();
}

export const AuditWizard: React.FC<AuditWizardProps> = ({
  initialZoneId,
  initialSubLineCode,
  initialAuditType = 'RANDOM',
  linkedSchedule,
  activePerson,
  selectedDate,
  customPrompts,
  onSubmitAudit,
  onSubmitQuickSpotIssue,
  onInspectPhoto,
}) => {
  const [entryMode, setEntryMode] = useState<'FULL_AUDIT' | 'QUICK_BEFORE_ISSUE'>('FULL_AUDIT');

  const [auditType, setAuditType] = useState<AuditType>(linkedSchedule ? 'PLANNED' : initialAuditType);
  const [zoneId, setZoneId] = useState<ZoneId>(linkedSchedule?.zoneId || initialZoneId);
  const [subLineCode, setSubLineCode] = useState<string>(
    linkedSchedule?.subLineCode || initialSubLineCode || ZONE_MAP[initialZoneId].subLines[0].code
  );
  const [shift, setShift] = useState<ShiftCode>(linkedSchedule?.shift || getCurrentShift());
  const [timing, setTiming] = useState<AuditTiming>(linkedSchedule ? 'Shift-Start' : 'Mid-Shift Spot');
  const [initiatorName, setInitiatorName] = useState<string>(
    linkedSchedule?.responsibleAuditor || activePerson
  );
  const [responsiblePerson, setResponsiblePerson] = useState<string>(() =>
    getShiftTeamLeader(linkedSchedule?.zoneId || initialZoneId, linkedSchedule?.shift || getCurrentShift())
  );

  // Step 1: Mandatory Overview Photo
  const [overviewPhoto, setOverviewPhoto] = useState<CapturedPhoto | null>(null);

  // Step 2: Critical Zero-Tolerance Gate
  const [criticalGatePassed, setCriticalGatePassed] = useState<boolean | null>(null);
  const [criticalPhoto, setCriticalPhoto] = useState<CapturedPhoto | null>(null);
  const [criticalDescription, setCriticalDescription] = useState('');
  const [criticalOwner, setCriticalOwner] = useState(responsiblePerson);

  // Quick Spot Issue state (anyone in plant snaps Before photo in 10 seconds)
  const [spotCategory, setSpotCategory] = useState<FiveSCategory>('SHINE');
  const [spotPhoto, setSpotPhoto] = useState<CapturedPhoto | null>(null);
  const [spotDescription, setSpotDescription] = useState('');
  const [spotTatHours, setSpotTatHours] = useState<number>(4);

  const createInitialDrafts = (owner: string): Record<Exclude<FiveSCategory, 'CRITICAL_GATE'>, ItemDraft> => ({
    SORT: { score: null, beforePhoto: null, problemDescription: '', assignedOwner: owner, targetTatHours: 8 },
    SET_IN_ORDER: { score: null, beforePhoto: null, problemDescription: '', assignedOwner: owner, targetTatHours: 8 },
    SHINE: { score: null, beforePhoto: null, problemDescription: '', assignedOwner: owner, targetTatHours: 4 },
    STANDARDIZE: { score: null, beforePhoto: null, problemDescription: '', assignedOwner: owner, targetTatHours: 8 },
    SUSTAIN: { score: null, beforePhoto: null, problemDescription: '', assignedOwner: owner, targetTatHours: 8 },
  });

  const [itemDrafts, setItemDrafts] = useState(() => createInitialDrafts(responsiblePerson));

  const syncShiftTeamLeader = (zId: ZoneId, sh: ShiftCode) => {
    const tl = getShiftTeamLeader(zId, sh);
    setResponsiblePerson(tl);
    setCriticalOwner(tl);
    setItemDrafts((prev) => {
      const next = { ...prev };
      (Object.keys(next) as Array<Exclude<FiveSCategory, 'CRITICAL_GATE'>>).forEach((k) => {
        next[k] = { ...next[k], assignedOwner: tl };
      });
      return next;
    });
  };

  useEffect(() => {
    if (linkedSchedule) {
      setEntryMode('FULL_AUDIT');
      setAuditType('PLANNED');
      setZoneId(linkedSchedule.zoneId);
      setSubLineCode(linkedSchedule.subLineCode);
      setShift(linkedSchedule.shift);
      setInitiatorName(linkedSchedule.responsibleAuditor);
      const tl = getShiftTeamLeader(linkedSchedule.zoneId, linkedSchedule.shift);
      setResponsiblePerson(tl);
      setCriticalOwner(tl);
      setItemDrafts(createInitialDrafts(tl));
    } else {
      setZoneId(initialZoneId);
      const nextSub = initialSubLineCode || ZONE_MAP[initialZoneId].subLines[0].code;
      setSubLineCode(nextSub);
      const tl = getShiftTeamLeader(initialZoneId, shift);
      setResponsiblePerson(tl);
      setCriticalOwner(tl);
      setItemDrafts(createInitialDrafts(tl));
    }
  }, [initialZoneId, initialSubLineCode, linkedSchedule]);

  const zone = ZONE_MAP[zoneId];
  const shiftVerifier = getShiftSupervisor(shift);
  const mfManager = getMinifactoryManager(zoneId);

  const handleZoneChange = (nextZone: ZoneId) => {
    setZoneId(nextZone);
    const firstSub = ZONE_MAP[nextZone].subLines[0];
    setSubLineCode(firstSub.code);
    const tl = getShiftTeamLeader(nextZone, shift);
    setResponsiblePerson(tl);
    setCriticalOwner(tl);
    setOverviewPhoto(null);
    setCriticalGatePassed(null);
    setCriticalPhoto(null);
    setCriticalDescription('');
    setItemDrafts(createInitialDrafts(tl));
  };

  const handleShiftChange = (nextShift: ShiftCode) => {
    setShift(nextShift);
    syncShiftTeamLeader(zoneId, nextShift);
  };

  const handleSubLineChange = (code: string) => {
    setSubLineCode(code);
    syncShiftTeamLeader(zoneId, shift);
  };

  const updateItem = (cat: Exclude<FiveSCategory, 'CRITICAL_GATE'>, patch: Partial<ItemDraft>) => {
    setItemDrafts((prev) => {
      const current = prev[cat];
      const nextScore = patch.score !== undefined ? patch.score : current.score;
      const autoTat =
        patch.score !== undefined && patch.score !== null
          ? getTargetTatHoursForIssue('AUDIT_DEVIATION', patch.score)
          : current.targetTatHours;
      return {
        ...prev,
        [cat]: { ...current, ...patch, targetTatHours: patch.targetTatHours ?? autoTat, score: nextScore },
      };
    });
  };

  const validation = useMemo(() => {
    const missing: string[] = [];
    if (!initiatorName.trim()) missing.push('Enter Initiator / Auditor Name');
    if (!overviewPhoto) missing.push(`Capture mandatory Zone Overview photo (${zone.mandatoryOverviewLabel})`);
    if (criticalGatePassed === null) {
      missing.push(`Answer Critical Non-Negotiable Gate (${zone.isEsdZone ? 'ESD Compliance' : 'Safety & Red Bins'})`);
    } else if (criticalGatePassed === false) {
      if (!criticalPhoto) missing.push('Capture mandatory live "Before" photo for failed Critical Gate');
      if (criticalDescription.trim().length < 5) missing.push('Enter Problem Description for failed Critical Gate');
    }

    let totalPoints = 0;
    let scoredCount = 0;
    for (const item of FIVE_S_CHECKLIST) {
      const d = itemDrafts[item.category];
      if (d.score === null) {
        missing.push(`Score ${item.number}. ${item.title} (1–5)`);
      } else {
        totalPoints += d.score;
        scoredCount += 1;
        if (d.score < 4) {
          if (!d.beforePhoto) missing.push(`Mandatory "Before" photo for ${item.number}. ${item.title} (scored ${d.score}/5)`);
          if (d.problemDescription.trim().length < 5) missing.push(`Problem Description for ${item.number}. ${item.title}`);
        }
      }
    }
    const rawScorePct = scoredCount === 5 ? Math.round((totalPoints / 25) * 100) : 0;
    return { missing, isReady: missing.length === 0, rawScorePct, scoredCount };
  }, [initiatorName, overviewPhoto, criticalGatePassed, criticalPhoto, criticalDescription, itemDrafts, zone]);

  const handleFullAuditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validation.isReady || !overviewPhoto || criticalGatePassed === null) return;

    const nowIso = new Date().toISOString();
    const auditId = `AUD-${subLineCode.replace(/[^A-Z0-9]/g, '')}-${Date.now().toString().slice(-4)}`;
    const collectedPhotos: CapturedPhoto[] = [overviewPhoto];
    const generatedCapas: CapaTicket[] = [];

    if (!criticalGatePassed && criticalPhoto) {
      collectedPhotos.push(criticalPhoto);
      generatedCapas.push({
        id: `CAPA-${Date.now().toString().slice(-4)}-CR`,
        date: selectedDate,
        zoneId,
        subLineCode,
        auditType,
        shift,
        auditId,
        source: 'CRITICAL_GATE',
        category: 'CRITICAL_GATE',
        categoryLabel: zone.criticalGateTitle,
        scoreGiven: 0,
        description: criticalDescription.trim(),
        initiatorName: initiatorName.trim(),
        assignedOwner: criticalOwner,
        verifierName: shiftVerifier,
        mfManagerName: mfManager,
        coordinatorName: COORDINATOR_5S_OWNER,
        targetTatHours: 2,
        targetClosureTime: addHoursIso(2),
        createdAt: nowIso,
        beforePhotoId: criticalPhoto.id,
        status: 'OPEN_PENDING_CLOSURE',
        reworkCount: 0,
      });
    }

    const items: AuditItemScore[] = FIVE_S_CHECKLIST.map((item) => {
      const d = itemDrafts[item.category];
      const score = d.score ?? 5;
      if (score <= 3 && d.beforePhoto) {
        collectedPhotos.push(d.beforePhoto);
        generatedCapas.push({
          id: `CAPA-${Date.now().toString().slice(-4)}-${item.number}S`,
          date: selectedDate,
          zoneId,
          subLineCode,
          auditType,
          shift,
          auditId,
          source: 'AUDIT_DEVIATION',
          category: item.category,
          categoryLabel: getCategoryLabel(item.category),
          scoreGiven: score,
          description: d.problemDescription.trim(),
          initiatorName: initiatorName.trim(),
          assignedOwner: d.assignedOwner,
          verifierName: shiftVerifier,
          mfManagerName: mfManager,
          coordinatorName: COORDINATOR_5S_OWNER,
          targetTatHours: d.targetTatHours,
          targetClosureTime: addHoursIso(d.targetTatHours),
          createdAt: nowIso,
          beforePhotoId: d.beforePhoto.id,
          status: 'OPEN_PENDING_CLOSURE',
          reworkCount: 0,
        });
      }
      return {
        category: item.category,
        score,
        photoId: d.beforePhoto?.id,
        note: d.problemDescription.trim() || undefined,
      };
    });

    const newAudit: AuditRecord = {
      id: auditId,
      date: selectedDate,
      zoneId,
      subLineCode,
      auditType,
      plannedScheduleId: linkedSchedule?.id,
      shift,
      timing,
      auditorName: initiatorName.trim(),
      responsiblePerson,
      verifierName: shiftVerifier,
      mfManagerName: mfManager,
      submittedAt: nowIso,
      overviewPhotoId: overviewPhoto.id,
      criticalGatePassed,
      criticalGatePhotoId: criticalPhoto?.id,
      criticalGateNote: criticalDescription.trim() || undefined,
      items,
      rawScorePct: validation.rawScorePct,
      effectiveScorePct: validation.rawScorePct,
      gembaOverrideIds: [],
      status: computeZoneStatus(validation.rawScorePct, criticalGatePassed),
    };

    onSubmitAudit(newAudit, generatedCapas, collectedPhotos);
  };

  const handleQuickSpotSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!spotPhoto || spotDescription.trim().length < 5 || !initiatorName.trim()) return;
    const nowIso = new Date().toISOString();
    const ticket: CapaTicket = {
      id: `CAPA-${Date.now().toString().slice(-4)}-RND`,
      date: selectedDate,
      zoneId,
      subLineCode,
      auditType: 'RANDOM',
      shift,
      source: 'RANDOM_SPOT',
      category: spotCategory,
      categoryLabel: getCategoryLabel(spotCategory),
      scoreGiven: spotCategory === 'CRITICAL_GATE' ? 0 : 2,
      description: spotDescription.trim(),
      initiatorName: initiatorName.trim(),
      assignedOwner: responsiblePerson,
      verifierName: shiftVerifier,
      mfManagerName: mfManager,
      coordinatorName: COORDINATOR_5S_OWNER,
      targetTatHours: spotTatHours,
      targetClosureTime: addHoursIso(spotTatHours),
      createdAt: nowIso,
      beforePhotoId: spotPhoto.id,
      status: 'OPEN_PENDING_CLOSURE',
      reworkCount: 0,
    };
    onSubmitQuickSpotIssue(ticket, spotPhoto);
    setSpotPhoto(null);
    setSpotDescription('');
  };

  return (
    <div className="space-y-3 pb-16 sm:pb-4">
      {/* MODE SWITCHER: FULL 5S AUDIT (PLANNED / RANDOM) vs QUICK BEFORE-PHOTO SPOT ISSUE */}
      <section className="mis-panel overflow-hidden">
        <div className="mis-panel-header px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4" style={{ color: 'var(--blue)' }} />
            <span className="text-[11.5px] font-extrabold uppercase">
              Start 5S Audit — Open to Anyone in Plant
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setEntryMode('FULL_AUDIT')}
              className="min-h-[32px] px-3 py-1 rounded text-[10.5px] font-extrabold cursor-pointer"
              style={{
                backgroundColor: entryMode === 'FULL_AUDIT' ? 'var(--blue)' : 'var(--bg-input)',
                color: entryMode === 'FULL_AUDIT' ? '#ffffff' : 'var(--text-main)',
                border: `1px solid ${entryMode === 'FULL_AUDIT' ? 'var(--blue)' : 'var(--border)'}`,
              }}
            >
              Full 5S Checklist Audit
            </button>
            <button
              type="button"
              onClick={() => setEntryMode('QUICK_BEFORE_ISSUE')}
              className="min-h-[32px] px-3 py-1 rounded text-[10.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
              style={{
                backgroundColor: entryMode === 'QUICK_BEFORE_ISSUE' ? 'var(--purple)' : 'var(--bg-input)',
                color: entryMode === 'QUICK_BEFORE_ISSUE' ? '#ffffff' : 'var(--text-main)',
                border: `1px solid ${entryMode === 'QUICK_BEFORE_ISSUE' ? 'var(--purple)' : 'var(--border)'}`,
              }}
            >
              <Zap className="w-3.5 h-3.5" /> Quick Random Before-Photo Ticket
            </button>
          </div>
        </div>

        {/* Shared Header Metadata Form (Photo 4 "Generate Audit" Clean Table/Form inspiration) */}
        <div className="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div>
            <label className="block text-[9.5px] font-extrabold uppercase mb-1" style={{ color: 'var(--text-muted)' }}>
              Audit Type
            </label>
            <div className="grid grid-cols-2 gap-1">
              {(['PLANNED', 'RANDOM'] as AuditType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setAuditType(t)}
                  className="min-h-[38px] rounded font-extrabold text-[10.5px] border cursor-pointer"
                  style={{
                    backgroundColor:
                      auditType === t ? (t === 'PLANNED' ? 'var(--blue)' : 'var(--purple)') : 'var(--bg-input)',
                    borderColor: auditType === t ? 'transparent' : 'var(--border)',
                    color: auditType === t ? '#ffffff' : 'var(--text-main)',
                  }}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[9.5px] font-extrabold uppercase mb-1" style={{ color: 'var(--text-muted)' }}>
              Area / Zone
            </label>
            <select
              value={zoneId}
              onChange={(e) => handleZoneChange(e.target.value as ZoneId)}
              className="w-full min-h-[38px] px-2 text-[11px] font-bold mis-input"
            >
              {PRODUCTION_ZONES.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[9.5px] font-extrabold uppercase mb-1" style={{ color: 'var(--text-muted)' }}>
              Sub-Line / Cell
            </label>
            <select
              value={subLineCode}
              onChange={(e) => handleSubLineChange(e.target.value)}
              className="w-full min-h-[38px] px-2 text-[11px] font-bold mis-input"
            >
              {zone.subLines.map((sl) => (
                <option key={sl.code} value={sl.code}>
                  {sl.code} — {sl.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[9.5px] font-extrabold uppercase mb-1" style={{ color: 'var(--text-muted)' }}>
              Shift
            </label>
            <select
              value={shift}
              onChange={(e) => handleShiftChange(e.target.value as ShiftCode)}
              className="w-full min-h-[38px] px-2 text-[11px] font-bold mis-input"
            >
              <option value="A">Shift A (06:00–14:30)</option>
              <option value="B">Shift B (14:30–22:30)</option>
              <option value="C">Shift C (22:30–06:00)</option>
            </select>
          </div>

          <div>
            <label className="block text-[9.5px] font-extrabold uppercase mb-1" style={{ color: 'var(--text-muted)' }}>
              {auditType === 'PLANNED' ? 'Planned Auditor' : 'Random Audit Initiator'}
            </label>
            <input
              type="text"
              list="plant-personnel-list"
              value={initiatorName}
              onChange={(e) => setInitiatorName(e.target.value)}
              className="w-full min-h-[38px] px-2 text-[11px] font-bold mis-input"
              placeholder="Type or select your name"
              required
            />
            <datalist id="plant-personnel-list">
              {PLANT_PERSONNEL.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-[9.5px] font-extrabold uppercase mb-1" style={{ color: 'var(--text-muted)' }}>
              MF Shift Team Leader (Closer)
            </label>
            <select
              value={responsiblePerson}
              onChange={(e) => setResponsiblePerson(e.target.value)}
              className="w-full min-h-[38px] px-2 text-[11px] font-bold mis-input"
            >
              {PLANT_PERSONNEL.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Live Governance Chain Banner */}
        <div
          className="mx-3 mb-3 px-3 py-2 rounded border flex flex-wrap items-center justify-between gap-2 text-[10.5px]"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}
        >
          <div className="flex flex-wrap items-center gap-1.5 font-bold">
            <span className="px-1.5 py-0.5 rounded bg-blue-600/15 text-blue-700 font-extrabold">
              1. {auditType === 'PLANNED' ? 'Auditor' : 'Initiator'}: {initiatorName.split(' (')[0]}
            </span>
            <span>→</span>
            <span className="px-1.5 py-0.5 rounded bg-amber-600/15 text-amber-700 font-extrabold">
              2. MF Sh-{shift} TL: {responsiblePerson.split(' (')[0]}
            </span>
            <span>→</span>
            <span className="px-1.5 py-0.5 rounded bg-emerald-600/15 text-emerald-700 font-extrabold">
              3. Shift {shift} Verifier: {shiftVerifier.split(' (')[0]}
            </span>
            <span>→</span>
            <span className="px-1.5 py-0.5 rounded bg-red-600/15 text-red-700 font-extrabold">
              4. Escalation: {mfManager.split(' (')[0]} & 5S Coordinator
            </span>
          </div>
        </div>

        {linkedSchedule && (
          <div
            className="mx-3 mb-3 px-3 py-1.5 rounded text-[10.5px] font-bold flex items-center justify-between"
            style={{ backgroundColor: 'var(--blue-soft)', color: 'var(--blue)', border: '1px solid rgba(37,99,235,0.3)' }}
          >
            <span>
              Executing Planned Audit Schedule {linkedSchedule.id} ({linkedSchedule.frequency} · Due {linkedSchedule.dueTime})
            </span>
            <span>Planned Auditor: {linkedSchedule.responsibleAuditor}</span>
          </div>
        )}
      </section>

      {/* QUICK RANDOM BEFORE-PHOTO ISSUE MODE */}
      {entryMode === 'QUICK_BEFORE_ISSUE' ? (
        <form onSubmit={handleQuickSpotSubmit} className="mis-panel p-3 space-y-3">
          <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'var(--border)' }}>
            <div>
              <div className="text-[12px] font-extrabold">
                Quick Random Observation — Snap Live "Before" Photo & Route to Shift {shift} Team Leader
              </div>
              <div className="text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                {responsiblePerson.split(' (')[0]} (MF Sh-{shift} TL) uploads After photo; Shift {shift} Supervisor ({shiftVerifier.split(' (')[0]}) verifies in-shift closure or escalates to {mfManager.split(' (')[0]} & 5S Coordinator.
              </div>
            </div>
          </div>

          <LiveCameraCapture
            zoneId={zoneId}
            shift={shift}
            auditorName={initiatorName}
            label={`BEFORE Photo · Random Spot Issue (${subLineCode})`}
            badgeType="BEFORE"
            capturedPhoto={spotPhoto}
            onCapture={setSpotPhoto}
            showGoldenStandard
            compact
            onInspectPhoto={onInspectPhoto}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[9.5px] font-extrabold uppercase mb-1" style={{ color: 'var(--text-muted)' }}>
                5S / Safety Category
              </label>
              <select
                value={spotCategory}
                onChange={(e) => {
                  const cat = e.target.value as FiveSCategory;
                  setSpotCategory(cat);
                  setSpotTatHours(cat === 'CRITICAL_GATE' ? 2 : 4);
                }}
                className="w-full min-h-[40px] px-2 text-[11px] font-bold mis-input"
              >
                <option value="CRITICAL_GATE">Critical Zero-Tolerance Gate (2h TAT)</option>
                {FIVE_S_CHECKLIST.map((c) => (
                  <option key={c.category} value={c.category}>
                    {c.number}. {c.title} ({c.japanese})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[9.5px] font-extrabold uppercase mb-1" style={{ color: 'var(--text-muted)' }}>
                Target TAT SLA (Hours)
              </label>
              <select
                value={spotTatHours}
                onChange={(e) => setSpotTatHours(Number(e.target.value))}
                className="w-full min-h-[40px] px-2 text-[11px] font-bold mis-input"
              >
                <option value={2}>2 Hours (Critical / ESD)</option>
                <option value={4}>4 Hours (Urgent Deviation)</option>
                <option value={8}>8 Hours (Before Shift End)</option>
              </select>
            </div>

            <div>
              <label className="block text-[9.5px] font-extrabold uppercase mb-1" style={{ color: 'var(--text-muted)' }}>
                Problem Description (Mandatory)
              </label>
              <input
                type="text"
                value={spotDescription}
                onChange={(e) => setSpotDescription(e.target.value)}
                className="w-full min-h-[40px] px-2.5 text-[11px] mis-input"
                placeholder="Describe exact non-compliance seen..."
                required
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!spotPhoto || spotDescription.trim().length < 5}
              className="min-h-[44px] px-5 py-2 rounded font-extrabold text-[11.5px] grad-primary cursor-pointer disabled:opacity-40"
            >
              Raise Random CAPA & Start TAT Clock
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleFullAuditSubmit} className="space-y-3">
          {/* STEP 1: MANDATORY ZONE OVERVIEW PHOTO */}
          <section className="mis-panel overflow-hidden">
            <div className="mis-panel-header px-3 py-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="px-1.5 py-0.5 rounded text-[9.5px] font-black grad-primary">STEP 1</span>
                <span className="text-[11px] font-extrabold uppercase">
                  Mandatory Zone Overview & Golden Standard Side-by-Side ({subLineCode})
                </span>
              </div>
              <span className="text-[10px] font-extrabold" style={{ color: overviewPhoto ? 'var(--green)' : 'var(--red)' }}>
                {overviewPhoto ? '✓ PHOTO WATERMARKED' : 'MANDATORY LIVE PHOTO'}
              </span>
            </div>
            <div className="p-2.5">
              <LiveCameraCapture
                zoneId={zoneId}
                shift={shift}
                auditorName={initiatorName}
                label={`${subLineCode} · ${zone.mandatoryOverviewLabel}`}
                badgeType="LIVE"
                capturedPhoto={overviewPhoto}
                onCapture={setOverviewPhoto}
                showGoldenStandard
                onInspectPhoto={onInspectPhoto}
              />
            </div>
          </section>

          {/* STEP 2: CRITICAL ZERO-TOLERANCE GATE */}
          <section
            className="mis-panel overflow-hidden"
            style={{
              borderColor: criticalGatePassed === false ? 'var(--red)' : 'var(--border)',
              borderTop: `3px solid ${zone.isEsdZone ? 'var(--red)' : 'var(--orange)'}`,
            }}
          >
            <div className="mis-panel-header px-3 py-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertOctagon className="w-4 h-4 shrink-0" style={{ color: 'var(--red)' }} />
                <span className="text-[11px] font-extrabold uppercase" style={{ color: 'var(--red)' }}>
                  STEP 2 · {zone.criticalGateTitle} (ZERO-TOLERANCE · 2h TAT)
                </span>
              </div>
              <span className="text-[10px] font-extrabold" style={{ color: 'var(--text-muted)' }}>
                {zone.isEsdZone ? 'NO = STOP STATION — ESD NON-COMPLIANCE' : 'NO = RED SAFETY ALERT'}
              </span>
            </div>

            <div className="p-3 space-y-2.5">
              <div className="text-[12px] font-bold">{zone.criticalGateQuestion}</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCriticalGatePassed(true)}
                  className="min-h-[48px] px-4 py-2 rounded font-extrabold text-[11.5px] border-2 flex items-center justify-center gap-2 cursor-pointer"
                  style={{
                    backgroundColor: criticalGatePassed === true ? 'rgba(22, 163, 74, 0.16)' : 'var(--bg-input)',
                    borderColor: criticalGatePassed === true ? 'var(--green)' : 'var(--border)',
                    color: criticalGatePassed === true ? 'var(--green)' : 'var(--text-main)',
                  }}
                >
                  <ShieldCheck className="w-4 h-4" /> YES — COMPLIANT (GATE PASS)
                </button>
                <button
                  type="button"
                  onClick={() => setCriticalGatePassed(false)}
                  className="min-h-[48px] px-4 py-2 rounded font-extrabold text-[11.5px] border-2 flex items-center justify-center gap-2 cursor-pointer"
                  style={{
                    backgroundColor: criticalGatePassed === false ? 'rgba(220, 38, 38, 0.16)' : 'var(--bg-input)',
                    borderColor: criticalGatePassed === false ? 'var(--red)' : 'var(--border)',
                    color: criticalGatePassed === false ? 'var(--red)' : 'var(--text-main)',
                  }}
                >
                  <AlertOctagon className="w-4 h-4" /> NO — NON-COMPLIANT ({zone.isEsdZone ? 'STOP STATION' : 'RED ALERT'})
                </button>
              </div>

              {criticalGatePassed === false && (
                <div className="p-2.5 rounded border space-y-2.5" style={{ backgroundColor: 'rgba(220, 38, 38, 0.06)', borderColor: 'var(--red)' }}>
                  <div className="flex items-center gap-1.5 text-[11px] font-black uppercase" style={{ color: 'var(--red)' }}>
                    <AlertTriangle className="w-4 h-4" /> {zone.criticalFailureBanner} (Target TAT: 2 Hours)
                  </div>
                  <LiveCameraCapture
                    zoneId={zoneId}
                    shift={shift}
                    auditorName={initiatorName}
                    label={`BEFORE Photo · Critical Gate Failure (${subLineCode})`}
                    badgeType="BEFORE"
                    capturedPhoto={criticalPhoto}
                    onCapture={setCriticalPhoto}
                    showGoldenStandard
                    compact
                    onInspectPhoto={onInspectPhoto}
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[9.5px] font-extrabold uppercase mb-1">Responsible for Closure</label>
                      <select
                        value={criticalOwner}
                        onChange={(e) => setCriticalOwner(e.target.value)}
                        className="w-full min-h-[38px] px-2 text-[11px] mis-input"
                      >
                        {PLANT_PERSONNEL.map((p) => (
                          <option key={p} value={p}>{p}</option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[9.5px] font-extrabold uppercase mb-1">Critical Finding Description</label>
                      <input
                        type="text"
                        value={criticalDescription}
                        onChange={(e) => setCriticalDescription(e.target.value)}
                        className="w-full min-h-[38px] px-2.5 text-[11px] mis-input"
                        placeholder="Describe non-compliance to trigger immediate Stop-Station CAPA..."
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* STEP 3: TABULAR 5S CHECKLIST SCORING (1 TO 5) */}
          <section className="mis-panel overflow-hidden">
            <div className="mis-panel-header px-3 py-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="px-1.5 py-0.5 rounded text-[9.5px] font-black grad-primary">STEP 3</span>
                <span className="text-[11px] font-extrabold uppercase">
                  5S Audit Table (Score 1–5 · Any Score &lt; 4 Triggers Mandatory Before Photo + TAT CAPA)
                </span>
              </div>
              <span className="text-[11px] font-black tabular-nums" style={{ color: 'var(--blue)' }}>
                {validation.scoredCount}/5 Scored {validation.scoredCount === 5 ? `· ${validation.rawScorePct}%` : ''}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="mis-table">
                <thead>
                  <tr>
                    <th className="w-40">5S Pillar</th>
                    <th>Checkpoint Criteria ({subLineCode})</th>
                    <th className="w-64 text-center">Score (1 = Poor · 5 = Golden Std)</th>
                    <th className="w-36 text-center">Evidence Gate</th>
                  </tr>
                </thead>
                <tbody>
                  {FIVE_S_CHECKLIST.map((item) => {
                    const draft = itemDrafts[item.category];
                    const promptText = customPrompts[zoneId]?.[item.category] || item.defaultPrompt;
                    const needsEvidence = draft.score !== null && draft.score < 4;

                    return (
                      <React.Fragment key={item.category}>
                        <tr style={{ backgroundColor: needsEvidence ? 'rgba(245, 158, 11, 0.08)' : undefined }}>
                          <td className="font-extrabold whitespace-nowrap">
                            {item.number}. {item.title}{' '}
                            <span className="font-semibold text-[10px]" style={{ color: 'var(--text-muted)' }}>
                              ({item.japanese})
                            </span>
                          </td>
                          <td className="text-[11px]">{promptText}</td>
                          <td>
                            <div className="grid grid-cols-5 gap-1">
                              {[1, 2, 3, 4, 5].map((val) => {
                                const active = draft.score === val;
                                const activeColor = val >= 4 ? 'var(--green)' : val === 3 ? 'var(--amber)' : 'var(--red)';
                                return (
                                  <button
                                    key={val}
                                    type="button"
                                    onClick={() => updateItem(item.category, { score: val })}
                                    className="min-h-[40px] rounded font-black text-[13px] tabular-nums border cursor-pointer"
                                    style={{
                                      backgroundColor: active ? activeColor : 'var(--bg-input)',
                                      borderColor: active ? activeColor : 'var(--border)',
                                      color: active ? '#ffffff' : 'var(--text-main)',
                                    }}
                                  >
                                    {val}
                                  </button>
                                );
                              })}
                            </div>
                          </td>
                          <td className="text-center font-extrabold text-[10px]">
                            {draft.score === null ? (
                              <span style={{ color: 'var(--text-muted)' }}>Pending Score</span>
                            ) : !needsEvidence ? (
                              <span style={{ color: 'var(--green)' }}>✓ OK (≥4)</span>
                            ) : draft.beforePhoto ? (
                              <span style={{ color: 'var(--green)' }}>✓ Before Photo OK</span>
                            ) : (
                              <span style={{ color: 'var(--red)' }}>Photo Required!</span>
                            )}
                          </td>
                        </tr>

                        {needsEvidence && (
                          <tr>
                            <td colSpan={4} style={{ backgroundColor: 'rgba(245, 158, 11, 0.06)' }}>
                              <div className="p-2 space-y-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-extrabold" style={{ color: 'var(--amber)' }}>
                                  <span className="inline-flex items-center gap-1">
                                    <Camera className="w-3.5 h-3.5" />
                                    Score {draft.score}/5 — Mandatory Live "Before" Photo & Auto-TAT Ticket ({draft.targetTatHours}h SLA)
                                  </span>
                                  <span>Shift {shift} Verifier: {shiftVerifier.split(' (')[0]}</span>
                                </div>

                                <LiveCameraCapture
                                  zoneId={zoneId}
                                  shift={shift}
                                  auditorName={initiatorName}
                                  label={`BEFORE Photo · ${subLineCode} ${item.number}. ${item.title} (${draft.score}/5)`}
                                  badgeType="BEFORE"
                                  capturedPhoto={draft.beforePhoto}
                                  onCapture={(photo) => updateItem(item.category, { beforePhoto: photo })}
                                  showGoldenStandard
                                  compact
                                  onInspectPhoto={onInspectPhoto}
                                />

                                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                                  <div className="sm:col-span-2">
                                    <label className="block text-[9.5px] font-extrabold uppercase mb-1">Problem Description</label>
                                    <input
                                      type="text"
                                      value={draft.problemDescription}
                                      onChange={(e) => updateItem(item.category, { problemDescription: e.target.value })}
                                      className="w-full min-h-[38px] px-2.5 text-[11px] mis-input"
                                      placeholder={`Describe ${item.title} deviation...`}
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[9.5px] font-extrabold uppercase mb-1">Responsible Person</label>
                                    <select
                                      value={draft.assignedOwner}
                                      onChange={(e) => updateItem(item.category, { assignedOwner: e.target.value })}
                                      className="w-full min-h-[38px] px-2 text-[11px] mis-input"
                                    >
                                      {PLANT_PERSONNEL.map((p) => (
                                        <option key={p} value={p}>{p}</option>
                                      ))}
                                    </select>
                                  </div>
                                  <div>
                                    <label className="block text-[9.5px] font-extrabold uppercase mb-1">Target TAT (SLA)</label>
                                    <select
                                      value={draft.targetTatHours}
                                      onChange={(e) => updateItem(item.category, { targetTatHours: Number(e.target.value) })}
                                      className="w-full min-h-[38px] px-2 text-[11px] mis-input font-bold"
                                    >
                                      <option value={2}>2 Hours (Critical)</option>
                                      <option value={4}>4 Hours (Urgent)</option>
                                      <option value={8}>8 Hours (Shift End)</option>
                                    </select>
                                  </div>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* SUBMIT READINESS BAR */}
          <section
            className="mis-panel p-3 flex flex-col md:flex-row md:items-center justify-between gap-3"
            style={{ borderColor: validation.isReady ? 'var(--green)' : 'var(--amber)' }}
          >
            <div className="flex-1">
              {validation.isReady ? (
                <div className="flex items-center gap-2 text-[12px] font-extrabold" style={{ color: 'var(--green)' }}>
                  <CheckCircle2 className="w-5 h-5" />
                  <span>
                    Audit Ready ({auditType} · {subLineCode}) · Score: {validation.rawScorePct}%
                  </span>
                </div>
              ) : (
                <div>
                  <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase" style={{ color: 'var(--amber)' }}>
                    <Lock className="w-4 h-4" /> {validation.missing.length} Required Item(s) Pending Before Submission:
                  </div>
                  <div className="mt-1 text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                    {validation.missing.slice(0, 3).join(' · ')}
                    {validation.missing.length > 3 ? ` (+${validation.missing.length - 3} more)` : ''}
                  </div>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={!validation.isReady}
              className="min-h-[46px] px-5 py-2 rounded font-extrabold text-[12px] grad-green cursor-pointer disabled:opacity-40 shrink-0"
            >
              Submit {auditType} 5S Audit ({validation.scoredCount === 5 ? `${validation.rawScorePct}%` : '--'})
            </button>
          </section>
        </form>
      )}
    </div>
  );
};
