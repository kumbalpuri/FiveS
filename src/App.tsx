import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  CalendarClock,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Flame,
  Home,
  Map,
  Menu,
  Moon,
  Radar,
  ShieldAlert,
  ShieldCheck,
  Sun,
  TrendingUp,
  Trophy,
  User,
  Wrench,
} from 'lucide-react';
import {
  AuditRecord,
  AuditType,
  CapaTicket,
  CapturedPhoto,
  CustomChecklistPrompts,
  FiveSCategory,
  GembaOverrideRecord,
  PlannedAuditSchedule,
  ShiftCode,
  ZoneId,
} from './types/audit';
import {
  computeZoneStatus,
  COORDINATOR_5S_OWNER,
  createDefaultCustomPrompts,
  getCategoryLabel,
  getCurrentShift,
  getMinifactoryManager,
  getShiftSupervisor,
  getTodayDateStr,
  getUserRoleMeta,
  PLANT_PERSONNEL,
  ZONE_MAP,
} from './data/zones';
import {
  exportDailyCsvReport,
  initializePlantData,
  loadThemePreference,
  savePhotoToVault,
  saveStoredAudits,
  saveStoredCapas,
  saveStoredOverrides,
  saveStoredPrompts,
  saveStoredSchedules,
  saveThemePreference,
} from './utils/storage';
import { CommandDashboard } from './components/CommandDashboard';
import { AnalyticsChartView } from './components/PlantVisualAnalytics';
import { AuditWizard } from './components/AuditWizard';
import { PlannedScheduleView } from './components/PlannedScheduleView';
import { CapaTracker } from './components/CapaTracker';
import { StandardsConfigView } from './components/StandardsConfigView';
import { LeaderboardView } from './components/LeaderboardView';
import { GembaOverrideModal } from './components/GembaOverrideModal';
import { CapaClosureModal } from './components/CapaClosureModal';
import { PhotoLightbox } from './components/PhotoLightbox';

type ActiveTab = 'DASHBOARD' | 'LEADERBOARD' | 'AUDIT' | 'PLANNED' | 'CAPA' | 'STANDARDS';

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadThemePreference());
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>('DASHBOARD');
  const [chartView, setChartView] = useState<AnalyticsChartView>('FLOOR_MAP');
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateStr());
  const [shiftFilter, setShiftFilter] = useState<ShiftCode | 'ALL'>('ALL');
  const [activePerson, setActivePerson] = useState<string>(COORDINATOR_5S_OWNER);

  const [auditTargetZone, setAuditTargetZone] = useState<ZoneId>('MF3');
  const [auditTargetSubLine, setAuditTargetSubLine] = useState<string | undefined>(undefined);
  const [auditInitialType, setAuditInitialType] = useState<AuditType>('RANDOM');
  const [linkedSchedule, setLinkedSchedule] = useState<PlannedAuditSchedule | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [audits, setAudits] = useState<AuditRecord[]>([]);
  const [capas, setCapas] = useState<CapaTicket[]>([]);
  const [overrides, setOverrides] = useState<GembaOverrideRecord[]>([]);
  const [schedules, setSchedules] = useState<PlannedAuditSchedule[]>([]);
  const [photos, setPhotos] = useState<Record<string, CapturedPhoto>>({});
  const [customPrompts, setCustomPrompts] = useState<CustomChecklistPrompts>(() =>
    createDefaultCustomPrompts()
  );

  // Modals
  const [gembaZoneId, setGembaZoneId] = useState<ZoneId | null>(null);
  const [closingTicket, setClosingTicket] = useState<CapaTicket | null>(null);
  const [lightbox, setLightbox] = useState<{ src: string; title: string; subtitle?: string } | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'alert' } | null>(null);

  const showToast = (message: string, tone: 'success' | 'alert' = 'success') => {
    setToast({ message, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  };

  useEffect(() => {
    if (theme === 'dark') {
      document.body.classList.add('dark-mode');
    } else {
      document.body.classList.remove('dark-mode');
    }
    saveThemePreference(theme);
  }, [theme]);

  useEffect(() => {
    let active = true;
    initializePlantData().then((data) => {
      if (!active) return;
      setAudits(data.audits);
      setCapas(data.capas);
      setOverrides(data.overrides);
      setSchedules(data.schedules);
      setPhotos(data.photos);
      setCustomPrompts(data.prompts);
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const myPendingActionCount = useMemo(() => {
    const meta = getUserRoleMeta(activePerson);
    if (meta.role === 'COORDINATOR_5S' || meta.role === 'PLANT_HEAD') {
      return capas.filter((c) => c.status === 'ESCALATED_TO_MANAGER').length;
    }
    if (meta.role === 'MF_MANAGER') {
      return capas.filter((c) => c.status === 'ESCALATED_TO_MANAGER' && c.mfManagerName === activePerson).length;
    }
    if (meta.role === 'SHIFT_SUPERVISOR') {
      return capas.filter(
        (c) =>
          (c.status === 'PENDING_VERIFICATION' || c.status === 'OPEN_PENDING_CLOSURE') &&
          c.verifierName === activePerson
      ).length;
    }
    return capas.filter((c) => c.assignedOwner === activePerson && c.status === 'OPEN_PENDING_CLOSURE').length;
  }, [capas, activePerson]);

  const totalOpenCapaCount = useMemo(
    () => capas.filter((c) => c.status !== 'VERIFIED_CLOSED').length,
    [capas]
  );
  const overduePlannedCount = useMemo(
    () => schedules.filter((s) => s.status === 'OVERDUE').length,
    [schedules]
  );

  const openDashboardWithChart = (view: AnalyticsChartView) => {
    setChartView(view);
    setActiveTab('DASHBOARD');
  };

  const handleStartAuditForSubLine = (zoneId: ZoneId, subLineCode?: string) => {
    setLinkedSchedule(null);
    setAuditTargetZone(zoneId);
    setAuditTargetSubLine(subLineCode);
    setAuditInitialType('RANDOM');
    setActiveTab('AUDIT');
  };

  const handleStartPlannedAudit = (schedule: PlannedAuditSchedule) => {
    setLinkedSchedule(schedule);
    setAuditTargetZone(schedule.zoneId);
    setAuditTargetSubLine(schedule.subLineCode);
    setAuditInitialType('PLANNED');
    setActiveTab('AUDIT');
  };

  const handleAddSchedule = (newSchedule: PlannedAuditSchedule) => {
    const next = [newSchedule, ...schedules];
    setSchedules(next);
    saveStoredSchedules(next);
    showToast(`Planned Audit ${newSchedule.id} assigned to ${newSchedule.responsibleAuditor.split(' (')[0]}.`, 'success');
  };

  const handleAuditSubmitted = async (
    newAudit: AuditRecord,
    generatedCapas: CapaTicket[],
    capturedPhotos: CapturedPhoto[]
  ) => {
    const photoMapPatch: Record<string, CapturedPhoto> = {};
    for (const p of capturedPhotos) {
      photoMapPatch[p.id] = p;
      await savePhotoToVault(p);
    }
    setPhotos((prev) => ({ ...prev, ...photoMapPatch }));

    const nextAudits = [newAudit, ...audits];
    setAudits(nextAudits);
    saveStoredAudits(nextAudits);

    if (generatedCapas.length > 0) {
      const nextCapas = [...generatedCapas, ...capas];
      setCapas(nextCapas);
      saveStoredCapas(nextCapas);
    }

    if (newAudit.auditType === 'PLANNED') {
      const nextSchedules = schedules.map((s) => {
        const matches =
          (newAudit.plannedScheduleId && s.id === newAudit.plannedScheduleId) ||
          (!newAudit.plannedScheduleId && s.subLineCode === newAudit.subLineCode && s.status !== 'COMPLETED');
        if (!matches) return s;
        return {
          ...s,
          status: 'COMPLETED' as const,
          completedCountThisMonth: Math.min(s.plannedCountThisMonth, s.completedCountThisMonth + 1),
          lastCompletedAt: newAudit.submittedAt,
          lastAuditId: newAudit.id,
        };
      });
      setSchedules(nextSchedules);
      saveStoredSchedules(nextSchedules);
    }

    setLinkedSchedule(null);
    setActiveTab('DASHBOARD');

    if (!newAudit.criticalGatePassed) {
      showToast(`${ZONE_MAP[newAudit.zoneId].criticalFailureBanner} — Stop-Station Alert Fired!`, 'alert');
    } else {
      showToast(
        `${newAudit.auditType} Audit Saved for ${newAudit.subLineCode} (${newAudit.effectiveScorePct}%)${
          generatedCapas.length ? ` · ${generatedCapas.length} TAT Ticket(s) Raised` : ''
        }`,
        'success'
      );
    }
  };

  const handleQuickSpotIssueSubmitted = async (ticket: CapaTicket, photo: CapturedPhoto) => {
    await savePhotoToVault(photo);
    setPhotos((prev) => ({ ...prev, [photo.id]: photo }));
    const nextCapas = [ticket, ...capas];
    setCapas(nextCapas);
    saveStoredCapas(nextCapas);
    setActiveTab('CAPA');
    showToast(
      `Random Ticket ${ticket.id} assigned to ${ticket.assignedOwner.split(' (')[0]} (${ticket.targetTatHours}h TAT started).`,
      'success'
    );
  };

  const handleGembaOverrideSubmit = async (payload: {
    outcome: 'CONFIRMED' | 'MISMATCH_PENALTY';
    categoryFlagged?: FiveSCategory;
    counterPhoto: CapturedPhoto;
    remarks: string;
    assignedOwner: string;
    plantHeadName: string;
  }) => {
    if (!gembaZoneId) return;
    const zone = ZONE_MAP[gembaZoneId];
    const nowIso = new Date().toISOString();

    await savePhotoToVault(payload.counterPhoto);
    setPhotos((prev) => ({ ...prev, [payload.counterPhoto.id]: payload.counterPhoto }));

    const latestAudit = [...audits]
      .filter((a) => a.zoneId === gembaZoneId && a.date === selectedDate)
      .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())[0];

    const overrideId = `GMB-${gembaZoneId}-${Date.now().toString().slice(-4)}`;
    let linkedCapaId: string | undefined;

    if (payload.outcome === 'MISMATCH_PENALTY') {
      const shiftForCapa = latestAudit?.shift || getCurrentShift();
      const capaId = `CAPA-${Date.now().toString().slice(-4)}-GMB`;
      linkedCapaId = capaId;

      const newCapa: CapaTicket = {
        id: capaId,
        date: selectedDate,
        zoneId: gembaZoneId,
        subLineCode: latestAudit?.subLineCode || zone.subLines[0].code,
        auditType: 'RANDOM',
        shift: shiftForCapa,
        auditId: latestAudit?.id,
        source: 'GEMBA_OVERRIDE',
        category: payload.categoryFlagged || 'SHINE',
        categoryLabel: getCategoryLabel(payload.categoryFlagged || 'SHINE'),
        scoreGiven: 1,
        description: `[PLANT HEAD GEMBA OVERRIDE -20 PTS] ${payload.remarks}`,
        initiatorName: payload.plantHeadName,
        assignedOwner: payload.assignedOwner,
        verifierName: getShiftSupervisor(shiftForCapa),
        mfManagerName: getMinifactoryManager(gembaZoneId),
        coordinatorName: COORDINATOR_5S_OWNER,
        targetTatHours: 4,
        targetClosureTime: new Date(Date.now() + 4 * 3600 * 1000).toISOString(),
        createdAt: nowIso,
        beforePhotoId: payload.counterPhoto.id,
        status: 'OPEN_PENDING_CLOSURE',
        reworkCount: 0,
      };
      const nextCapas = [newCapa, ...capas];
      setCapas(nextCapas);
      saveStoredCapas(nextCapas);

      if (latestAudit) {
        const updatedAudits = audits.map((a) => {
          if (a.id !== latestAudit.id) return a;
          const nextEffective = Math.max(0, a.effectiveScorePct - 20);
          return {
            ...a,
            effectiveScorePct: nextEffective,
            gembaOverrideIds: [...a.gembaOverrideIds, overrideId],
            status: computeZoneStatus(nextEffective, a.criticalGatePassed),
          };
        });
        setAudits(updatedAudits);
        saveStoredAudits(updatedAudits);
      }
    }

    const newOverride: GembaOverrideRecord = {
      id: overrideId,
      date: selectedDate,
      zoneId: gembaZoneId,
      subLineCode: latestAudit?.subLineCode,
      shift: latestAudit?.shift || getCurrentShift(),
      auditId: latestAudit?.id || 'NO_PRIOR_AUDIT',
      supervisorName: latestAudit?.auditorName || 'Unassigned',
      plantHeadName: payload.plantHeadName,
      outcome: payload.outcome,
      categoryFlagged: payload.categoryFlagged,
      pointsDeducted: payload.outcome === 'MISMATCH_PENALTY' ? 20 : 0,
      counterPhotoId: payload.counterPhoto.id,
      remarks: payload.remarks,
      createdAt: nowIso,
      linkedCapaId,
    };

    const nextOverrides = [newOverride, ...overrides];
    setOverrides(nextOverrides);
    saveStoredOverrides(nextOverrides);
    setGembaZoneId(null);

    if (payload.outcome === 'MISMATCH_PENALTY') {
      showToast(`Audit Mismatch Logged on ${zone.shortName}: -20 pts deducted & CAPA ${linkedCapaId} assigned.`, 'alert');
    } else {
      showToast(`Gemba Walk Confirmed on ${zone.shortName}.`, 'success');
    }
  };

  const handleConfirmCapaClosure = async (
    ticketId: string,
    afterPhoto: CapturedPhoto,
    closureNotes: string,
    closedBy: string
  ) => {
    await savePhotoToVault(afterPhoto);
    setPhotos((prev) => ({ ...prev, [afterPhoto.id]: afterPhoto }));

    let wasEscalated = false;
    const nextCapas = capas.map((c) => {
      if (c.id !== ticketId) return c;
      wasEscalated = c.status === 'ESCALATED_TO_MANAGER';
      return {
        ...c,
        status: wasEscalated ? ('ESCALATED_TO_MANAGER' as const) : ('PENDING_VERIFICATION' as const),
        afterPhotoId: afterPhoto.id,
        afterSubmittedAt: new Date().toISOString(),
        closedBy,
        closureNotes,
      };
    });
    setCapas(nextCapas);
    saveStoredCapas(nextCapas);
    setClosingTicket(null);
    showToast(
      wasEscalated
        ? `${ticketId} Minifactory Manager After-Photo Uploaded — Awaiting 5S Coordinator Final Sign-Off.`
        : `${ticketId} Team Leader After-Photo Submitted — Routed to Shift Supervisor for Verification.`,
      'success'
    );
  };

  const handleVerifyCapa = (ticketId: string, verdict: 'APPROVED' | 'REJECTED', verifierName: string) => {
    const nextCapas = capas.map((c) => {
      if (c.id !== ticketId) return c;
      if (verdict === 'REJECTED') {
        return {
          ...c,
          status: 'OPEN_PENDING_CLOSURE' as const,
          afterSubmittedAt: undefined,
          reworkCount: (c.reworkCount || 0) + 1,
          closureNotes: `${c.closureNotes || ''} [Rejected by ${verifierName} — Rework Required]`,
        };
      }
      return {
        ...c,
        status: 'VERIFIED_CLOSED' as const,
        verifiedAt: new Date().toISOString(),
        verifiedBy: verifierName,
      };
    });
    setCapas(nextCapas);
    saveStoredCapas(nextCapas);
    showToast(
      verdict === 'APPROVED'
        ? `${ticketId} Verified & Closed by ${verifierName.split(' (')[0]}.`
        : `${ticketId} Rejected by Shift Supervisor — Returned to Shift Team Leader (-15 Rework Penalty).`,
      verdict === 'APPROVED' ? 'success' : 'alert'
    );
  };

  const handleEscalateCapa = (ticketId: string, escalatedBy: string, reason: string) => {
    const nextCapas = capas.map((c) => {
      if (c.id !== ticketId) return c;
      return {
        ...c,
        status: 'ESCALATED_TO_MANAGER' as const,
        escalatedAt: new Date().toISOString(),
        escalatedBy,
        escalationReason: reason,
      };
    });
    setCapas(nextCapas);
    saveStoredCapas(nextCapas);
    const ticket = capas.find((c) => c.id === ticketId);
    showToast(
      `${ticketId} Escalated by ${escalatedBy.split(' (')[0]} to ${
        ticket ? ticket.mfManagerName.split(' (')[0] : 'MF Manager'
      } & 5S Coordinator.`,
      'alert'
    );
  };

  const handleSaveCustomPrompts = (updated: CustomChecklistPrompts) => {
    setCustomPrompts(updated);
    saveStoredPrompts(updated);
    showToast('Zone 5S Audit Checkpoints Saved.', 'success');
  };

  const handleExportCsv = () => {
    exportDailyCsvReport(selectedDate, audits, capas, overrides, schedules);
    showToast(`Exported Daily 5S, Planned Schedule & TAT CAPA Report (${selectedDate}) as CSV.`, 'success');
  };

  const latestAuditForGembaModal = gembaZoneId
    ? [...audits]
        .filter((a) => a.zoneId === gembaZoneId && a.date === selectedDate)
        .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())[0] || null
    : null;

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg-main)', color: 'var(--text-main)' }}>
      {/* EXACT 5S CENTRAL STEEL-ROYAL BLUE TOP HEADER BAR (#36558f) */}
      <header className="sticky top-0 z-30 shadow-sm grad-primary-bar">
        <div className="px-3 h-[44px] flex items-center justify-between gap-2">
          {/* Left: Hamburger Sidebar Toggle + Home Link */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              className="hidden md:flex w-8 h-8 rounded items-center justify-center hover:bg-white/15 text-white cursor-pointer"
              aria-label="Toggle Left Navigation Sidebar"
            >
              <Menu className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => openDashboardWithChart('FLOOR_MAP')}
              className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-white/90 hover:text-white cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Home</span>
            </button>
          </div>

          {/* Center: Crisp Centered Title matching Attachment 1 & 2 */}
          <div className="text-[15px] font-extrabold tracking-wide text-white truncate">
            5S Central
          </div>

          {/* Right: Active Plant User, My Pending Badge, Date, Shift, Export, Theme */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center gap-1 bg-white/15 border border-white/25 rounded px-2 h-[28px]">
              <User className="w-3.5 h-3.5 text-white shrink-0" />
              <select
                value={activePerson}
                onChange={(e) => setActivePerson(e.target.value)}
                className="bg-transparent text-white text-[10.5px] font-bold focus:outline-none max-w-[140px] cursor-pointer"
                aria-label="Active Plant User"
              >
                {PLANT_PERSONNEL.map((p) => (
                  <option key={p} value={p} className="text-slate-900">
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('CAPA')}
              className="h-[28px] px-2 rounded text-[10px] font-extrabold cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: myPendingActionCount > 0 ? '#e89611' : 'rgba(255,255,255,0.18)',
                color: '#ffffff',
              }}
              title="Pending actions / escalations for selected role"
            >
              Action Queue: {myPendingActionCount}
            </button>

            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="hidden lg:block h-[28px] px-1.5 text-[10px] font-bold tabular-nums rounded bg-white text-slate-900 border-0 cursor-pointer"
              aria-label="Audit Date"
            />

            <select
              value={shiftFilter}
              onChange={(e) => setShiftFilter(e.target.value as ShiftCode | 'ALL')}
              className="hidden sm:block h-[28px] px-1.5 text-[10px] font-bold rounded bg-white text-slate-900 border-0 cursor-pointer"
              aria-label="Shift Filter"
            >
              <option value="ALL">All Shifts</option>
              <option value="A">Shift A</option>
              <option value="B">Shift B</option>
              <option value="C">Shift C</option>
            </select>

            <button
              type="button"
              onClick={handleExportCsv}
              className="h-[28px] px-2 rounded text-[10px] font-extrabold grad-green inline-flex items-center gap-1 cursor-pointer"
              title="Export Daily 5S & TAT CSV"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">CSV</span>
            </button>

            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              className="h-[28px] w-[28px] rounded bg-white/15 border border-white/25 flex items-center justify-center cursor-pointer text-white"
              aria-label="Toggle Theme"
            >
              {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </header>

      {/* TOAST */}
      {toast && (
        <div className="fixed top-14 right-3 z-50 max-w-md">
          <div
            className="px-3.5 py-2.5 rounded-md border shadow-xl flex items-center gap-2 text-[11px] font-extrabold"
            style={{
              backgroundColor: toast.tone === 'alert' ? '#b91c1c' : '#15803d',
              borderColor: toast.tone === 'alert' ? '#ef4444' : '#22c55e',
              color: '#ffffff',
            }}
          >
            {toast.tone === 'alert' ? <ShieldAlert className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* WORKSPACE BODY: COLLAPSIBLE DARK-SLATE SIDEBAR (Attachment 1 & 4 style) + BRIGHT CANVAS */}
      <div className="flex-1 flex min-h-0">
        {sidebarOpen && (
          <aside
            className="hidden md:flex flex-col w-[200px] shrink-0 border-r py-2.5 px-2 gap-0.5 select-none"
            style={{ backgroundColor: 'var(--sidebar-bg)', borderColor: 'var(--border)', color: 'var(--sidebar-text)' }}
          >
            <div className="px-2.5 py-1 text-[9.5px] font-extrabold uppercase tracking-wider text-slate-400">
              5S Status & Views
            </div>
            <button
              type="button"
              onClick={() => openDashboardWithChart('FLOOR_MAP')}
              className="w-full px-2.5 py-1.5 rounded text-left text-[11px] font-bold flex items-center gap-2 cursor-pointer"
              style={{
                backgroundColor: activeTab === 'DASHBOARD' && chartView === 'FLOOR_MAP' ? '#36558f' : 'transparent',
                color: activeTab === 'DASHBOARD' && chartView === 'FLOOR_MAP' ? '#ffffff' : 'var(--sidebar-text)',
              }}
            >
              <Map className="w-3.5 h-3.5 shrink-0" />
              <span>Plant Floor Map</span>
            </button>

            <button
              type="button"
              onClick={() => openDashboardWithChart('BAR_STATUS')}
              className="w-full px-2.5 py-1.5 rounded text-left text-[11px] font-bold flex items-center gap-2 cursor-pointer"
              style={{
                backgroundColor: activeTab === 'DASHBOARD' && chartView === 'BAR_STATUS' ? '#36558f' : 'transparent',
                color: activeTab === 'DASHBOARD' && chartView === 'BAR_STATUS' ? '#ffffff' : 'var(--sidebar-text)',
              }}
            >
              <BarChart3 className="w-3.5 h-3.5 shrink-0" />
              <span>5S Status (Bars)</span>
            </button>

            <button
              type="button"
              onClick={() => openDashboardWithChart('HEAT_MAP')}
              className="w-full px-2.5 py-1.5 rounded text-left text-[11px] font-bold flex items-center gap-2 cursor-pointer"
              style={{
                backgroundColor: activeTab === 'DASHBOARD' && chartView === 'HEAT_MAP' ? '#36558f' : 'transparent',
                color: activeTab === 'DASHBOARD' && chartView === 'HEAT_MAP' ? '#ffffff' : 'var(--sidebar-text)',
              }}
            >
              <Flame className="w-3.5 h-3.5 shrink-0" />
              <span>Score Heat Map</span>
            </button>

            <button
              type="button"
              onClick={() => openDashboardWithChart('RADAR')}
              className="w-full px-2.5 py-1.5 rounded text-left text-[11px] font-bold flex items-center gap-2 cursor-pointer"
              style={{
                backgroundColor: activeTab === 'DASHBOARD' && chartView === 'RADAR' ? '#36558f' : 'transparent',
                color: activeTab === 'DASHBOARD' && chartView === 'RADAR' ? '#ffffff' : 'var(--sidebar-text)',
              }}
            >
              <Radar className="w-3.5 h-3.5 shrink-0" />
              <span>Compare Results</span>
            </button>

            <button
              type="button"
              onClick={() => openDashboardWithChart('MNG_TREND')}
              className="w-full px-2.5 py-1.5 rounded text-left text-[11px] font-bold flex items-center gap-2 cursor-pointer"
              style={{
                backgroundColor: activeTab === 'DASHBOARD' && chartView === 'MNG_TREND' ? '#36558f' : 'transparent',
                color: activeTab === 'DASHBOARD' && chartView === 'MNG_TREND' ? '#ffffff' : 'var(--sidebar-text)',
              }}
            >
              <TrendingUp className="w-3.5 h-3.5 shrink-0" />
              <span>MNG Trend Report</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('LEADERBOARD')}
              className="w-full px-2.5 py-1.5 rounded text-left text-[11px] font-bold flex items-center gap-2 cursor-pointer"
              style={{
                backgroundColor: activeTab === 'LEADERBOARD' ? '#36558f' : 'transparent',
                color: activeTab === 'LEADERBOARD' ? '#ffffff' : 'var(--sidebar-text)',
              }}
            >
              <Trophy className="w-3.5 h-3.5 shrink-0" />
              <span>Leaderboard</span>
            </button>

            <div className="px-2.5 pt-3 pb-1 text-[9.5px] font-extrabold uppercase tracking-wider text-slate-400">
              Corrective Actions
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('CAPA')}
              className="w-full px-2.5 py-1.5 rounded text-left text-[11px] font-bold flex items-center justify-between gap-2 cursor-pointer"
              style={{
                backgroundColor: activeTab === 'CAPA' ? '#36558f' : 'transparent',
                color: activeTab === 'CAPA' ? '#ffffff' : 'var(--sidebar-text)',
              }}
            >
              <span className="flex items-center gap-2">
                <Wrench className="w-3.5 h-3.5 shrink-0" />
                <span>CAPA & TAT Queue</span>
              </span>
              <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-amber-500 text-white tabular-nums">
                {totalOpenCapaCount}
              </span>
            </button>

            <div className="px-2.5 pt-3 pb-1 text-[9.5px] font-extrabold uppercase tracking-wider text-slate-400">
              Audits (Open to All)
            </div>
            <button
              type="button"
              onClick={() => {
                setLinkedSchedule(null);
                setAuditInitialType('RANDOM');
                setActiveTab('AUDIT');
              }}
              className="w-full px-2.5 py-1.5 rounded text-left text-[11px] font-bold flex items-center gap-2 cursor-pointer"
              style={{
                backgroundColor: activeTab === 'AUDIT' ? '#36558f' : 'transparent',
                color: activeTab === 'AUDIT' ? '#ffffff' : 'var(--sidebar-text)',
              }}
            >
              <Camera className="w-3.5 h-3.5 shrink-0" />
              <span>Start Audit / Spot</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('PLANNED')}
              className="w-full px-2.5 py-1.5 rounded text-left text-[11px] font-bold flex items-center justify-between gap-2 cursor-pointer"
              style={{
                backgroundColor: activeTab === 'PLANNED' ? '#36558f' : 'transparent',
                color: activeTab === 'PLANNED' ? '#ffffff' : 'var(--sidebar-text)',
              }}
            >
              <span className="flex items-center gap-2">
                <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                <span>Planned Schedule</span>
              </span>
              {overduePlannedCount > 0 && (
                <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-red-600 text-white tabular-nums">
                  {overduePlannedCount}
                </span>
              )}
            </button>

            <div className="px-2.5 pt-3 pb-1 text-[9.5px] font-extrabold uppercase tracking-wider text-slate-400">
              Administration
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('STANDARDS')}
              className="w-full px-2.5 py-1.5 rounded text-left text-[11px] font-bold flex items-center gap-2 cursor-pointer"
              style={{
                backgroundColor: activeTab === 'STANDARDS' ? '#36558f' : 'transparent',
                color: activeTab === 'STANDARDS' ? '#ffffff' : 'var(--sidebar-text)',
              }}
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Golden Standards</span>
            </button>

            <button
              type="button"
              onClick={() => setGembaZoneId('MF3')}
              className="mt-2 w-full px-2.5 py-1.5 rounded text-left text-[11px] font-extrabold flex items-center gap-2 cursor-pointer bg-red-600/20 text-red-300 border border-red-500/40 hover:bg-red-600/30"
            >
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              <span>Gemba Override (-20)</span>
            </button>
          </aside>
        )}

        {/* MAIN CONTENT AREA */}
        <main className="flex-1 min-w-0 p-2.5 sm:p-3 overflow-x-hidden">
          {isLoading ? (
            <div className="py-16 text-center text-[12px] font-bold" style={{ color: 'var(--text-muted)' }}>
              Loading 5S Central Plant Floor Map & Watermarked Evidence Vault...
            </div>
          ) : activeTab === 'DASHBOARD' ? (
            <CommandDashboard
              selectedDate={selectedDate}
              shiftFilter={shiftFilter}
              activePerson={activePerson}
              chartView={chartView}
              onChangeChartView={setChartView}
              audits={audits}
              capas={capas}
              overrides={overrides}
              schedules={schedules}
              photos={photos}
              onOpenGembaModal={(z) => setGembaZoneId(z)}
              onStartAuditForSubLine={handleStartAuditForSubLine}
              onOpenCapaClosure={(t) => setClosingTicket(t)}
              onVerifyCapa={handleVerifyCapa}
              onEscalateCapa={handleEscalateCapa}
              onInspectPhoto={(src, title, subtitle) => setLightbox({ src, title, subtitle })}
              onNavigateTab={setActiveTab}
              onExportCsv={handleExportCsv}
            />
          ) : activeTab === 'LEADERBOARD' ? (
            <LeaderboardView
              audits={audits}
              capas={capas}
              schedules={schedules}
              selectedDate={selectedDate}
              activePerson={activePerson}
              onStartAuditForZone={(z) => handleStartAuditForSubLine(z)}
            />
          ) : activeTab === 'AUDIT' ? (
            <AuditWizard
              initialZoneId={auditTargetZone}
              initialSubLineCode={auditTargetSubLine}
              initialAuditType={auditInitialType}
              linkedSchedule={linkedSchedule}
              activePerson={activePerson}
              selectedDate={selectedDate}
              customPrompts={customPrompts}
              onSubmitAudit={handleAuditSubmitted}
              onSubmitQuickSpotIssue={handleQuickSpotIssueSubmitted}
              onInspectPhoto={(src, title, subtitle) => setLightbox({ src, title, subtitle })}
            />
          ) : activeTab === 'PLANNED' ? (
            <PlannedScheduleView
              schedules={schedules}
              activePerson={activePerson}
              onStartPlannedAudit={handleStartPlannedAudit}
              onAddSchedule={handleAddSchedule}
            />
          ) : activeTab === 'CAPA' ? (
            <CapaTracker
              capas={capas}
              photos={photos}
              activePerson={activePerson}
              onOpenCapaClosure={(t) => setClosingTicket(t)}
              onVerifyCapa={handleVerifyCapa}
              onEscalateCapa={handleEscalateCapa}
              onInspectPhoto={(src, title, subtitle) => setLightbox({ src, title, subtitle })}
            />
          ) : (
            <StandardsConfigView
              customPrompts={customPrompts}
              onSavePrompts={handleSaveCustomPrompts}
              onInspectPhoto={(src, title, subtitle) => setLightbox({ src, title, subtitle })}
            />
          )}
        </main>
      </div>

      {/* MOBILE THUMB-ZONE BOTTOM NAV */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t grid grid-cols-6 h-[54px]"
        style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border)' }}
        aria-label="Mobile Navigation"
      >
        <button
          type="button"
          onClick={() => openDashboardWithChart('FLOOR_MAP')}
          className="flex flex-col items-center justify-center gap-0.5 text-[9px] font-extrabold cursor-pointer"
          style={{ color: activeTab === 'DASHBOARD' && chartView === 'FLOOR_MAP' ? 'var(--topbar-bg)' : 'var(--text-muted)' }}
        >
          <Map className="w-4 h-4" />
          <span>Floor Map</span>
        </button>

        <button
          type="button"
          onClick={() => openDashboardWithChart('BAR_STATUS')}
          className="flex flex-col items-center justify-center gap-0.5 text-[9px] font-extrabold cursor-pointer"
          style={{ color: activeTab === 'DASHBOARD' && chartView === 'BAR_STATUS' ? 'var(--topbar-bg)' : 'var(--text-muted)' }}
        >
          <BarChart3 className="w-4 h-4" />
          <span>5S Bars</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('LEADERBOARD')}
          className="flex flex-col items-center justify-center gap-0.5 text-[9px] font-extrabold cursor-pointer"
          style={{ color: activeTab === 'LEADERBOARD' ? 'var(--topbar-bg)' : 'var(--text-muted)' }}
        >
          <Trophy className="w-4 h-4" />
          <span>Leaders</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setLinkedSchedule(null);
            setActiveTab('AUDIT');
          }}
          className="flex flex-col items-center justify-center gap-0.5 text-[9px] font-extrabold cursor-pointer"
          style={{ color: activeTab === 'AUDIT' ? 'var(--topbar-bg)' : 'var(--text-muted)' }}
        >
          <ClipboardCheck className="w-4 h-4" />
          <span>Audit</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('PLANNED')}
          className="flex flex-col items-center justify-center gap-0.5 text-[9px] font-extrabold cursor-pointer"
          style={{ color: activeTab === 'PLANNED' ? 'var(--topbar-bg)' : 'var(--text-muted)' }}
        >
          <CalendarClock className="w-4 h-4" />
          <span>Planned</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('CAPA')}
          className="flex flex-col items-center justify-center gap-0.5 text-[9px] font-extrabold cursor-pointer"
          style={{ color: activeTab === 'CAPA' ? 'var(--topbar-bg)' : 'var(--text-muted)' }}
        >
          <Wrench className="w-4 h-4" />
          <span>CAPA ({totalOpenCapaCount})</span>
        </button>
      </nav>

      {/* GEMBA SPOT-CHECK / PLANT HEAD OVERRIDE MODAL */}
      {gembaZoneId && (
        <GembaOverrideModal
          zoneId={gembaZoneId}
          latestAudit={latestAuditForGembaModal}
          shift={shiftFilter === 'ALL' ? getCurrentShift() : shiftFilter}
          plantHeadName={activePerson}
          photos={photos}
          onClose={() => setGembaZoneId(null)}
          onSubmitOverride={handleGembaOverrideSubmit}
          onInspectPhoto={(src, title, subtitle) => setLightbox({ src, title, subtitle })}
        />
      )}

      {/* CLOSED-LOOP CAPA AFTER-PHOTO MODAL */}
      {closingTicket && (
        <CapaClosureModal
          ticket={closingTicket}
          beforePhoto={photos[closingTicket.beforePhotoId]}
          onClose={() => setClosingTicket(null)}
          onConfirmClosure={handleConfirmCapaClosure}
          onInspectPhoto={(src, title, subtitle) => setLightbox({ src, title, subtitle })}
        />
      )}

      {/* FULL-RESOLUTION PHOTO LIGHTBOX */}
      {lightbox && (
        <PhotoLightbox
          src={lightbox.src}
          title={lightbox.title}
          subtitle={lightbox.subtitle}
          onClose={() => setLightbox(null)}
        />
      )}
    </div>
  );
}
