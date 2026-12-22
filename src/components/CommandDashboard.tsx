import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  ArrowUpRight,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eye,
  Filter,
  Image as ImageIcon,
  RotateCcw,
  ShieldAlert,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import {
  AuditRecord,
  CapaTicket,
  CapturedPhoto,
  FiveSCategory,
  GembaOverrideRecord,
  PlannedAuditSchedule,
  ShiftCode,
  ZoneId,
} from '../types/audit';
import { computeTicketTat, getCategoryLabel, PRODUCTION_ZONES, ZONE_MAP } from '../data/zones';
import { BadgeVariant, StatusBadge } from './StatusBadge';
import { AnalyticsChartView, PlantVisualAnalytics } from './PlantVisualAnalytics';
import { MinifactoryHeatMap } from './MinifactoryHeatMap';

interface CommandDashboardProps {
  selectedDate: string;
  shiftFilter: ShiftCode | 'ALL';
  activePerson: string;
  chartView: AnalyticsChartView;
  onChangeChartView: (view: AnalyticsChartView) => void;
  audits: AuditRecord[];
  capas: CapaTicket[];
  overrides: GembaOverrideRecord[];
  schedules: PlannedAuditSchedule[];
  photos: Record<string, CapturedPhoto>;
  onOpenGembaModal: (zoneId: ZoneId) => void;
  onStartAuditForSubLine: (zoneId: ZoneId, subLineCode?: string) => void;
  onOpenCapaClosure: (ticket: CapaTicket) => void;
  onVerifyCapa: (ticketId: string, verdict: 'APPROVED' | 'REJECTED', verifierName: string) => void;
  onEscalateCapa: (ticketId: string, escalatedBy: string, reason: string) => void;
  onInspectPhoto: (src: string, title: string, subtitle?: string) => void;
  onNavigateTab: (tab: 'DASHBOARD' | 'LEADERBOARD' | 'AUDIT' | 'PLANNED' | 'CAPA' | 'STANDARDS') => void;
  onExportCsv: () => void;
}

export const CommandDashboard: React.FC<CommandDashboardProps> = ({
  selectedDate,
  shiftFilter,
  activePerson,
  chartView,
  onChangeChartView,
  audits,
  capas,
  overrides,
  schedules,
  photos,
  onOpenGembaModal,
  onStartAuditForSubLine,
  onOpenCapaClosure,
  onVerifyCapa,
  onEscalateCapa,
  onInspectPhoto,
  onNavigateTab,
  onExportCsv,
}) => {
  const [evidenceZoneFilter, setEvidenceZoneFilter] = useState<'ALL' | ZoneId>('ALL');
  const [evidenceCategoryFilter, setEvidenceCategoryFilter] = useState<'ALL' | 'OVERVIEW' | FiveSCategory>('ALL');
  const [evidenceSortBy, setEvidenceSortBy] = useState<'NEWEST' | 'ZONE_CATEGORY' | 'CATEGORY_ZONE'>('NEWEST');

  const dateAudits = useMemo(
    () =>
      audits.filter(
        (a) => a.date === selectedDate && (shiftFilter === 'ALL' || a.shift === shiftFilter)
      ),
    [audits, selectedDate, shiftFilter]
  );

  const dateOverrides = useMemo(
    () =>
      overrides.filter(
        (o) => o.date === selectedDate && (shiftFilter === 'ALL' || o.shift === shiftFilter)
      ),
    [overrides, selectedDate, shiftFilter]
  );

  const allEvidencePhotos = useMemo(() => {
    type EvidenceCategoryKey = 'OVERVIEW' | FiveSCategory;
    interface EvidenceEntry {
      entryKey: string;
      sourceKind: 'AUDIT' | 'CAPA' | 'GEMBA';
      photoStageLabel: string;
      recordId: string;
      zoneId: ZoneId;
      subLineCode: string;
      shift: ShiftCode;
      category: EvidenceCategoryKey;
      categoryLabel: string;
      capturedBy: string;
      summary: string;
      statusLabel: BadgeVariant;
      photo: CapturedPhoto;
      capturedAtMs: number;
    }

    const items: EvidenceEntry[] = [];

    for (const a of dateAudits) {
      const ov = photos[a.overviewPhotoId];
      if (ov) {
        items.push({
          entryKey: `aud-ov-${a.id}`,
          sourceKind: 'AUDIT',
          photoStageLabel: 'Audit Overview',
          recordId: a.id,
          zoneId: a.zoneId,
          subLineCode: a.subLineCode,
          shift: a.shift,
          category: 'OVERVIEW',
          categoryLabel: 'Zone Overview',
          capturedBy: a.auditorName,
          summary: `${a.auditType} Audit (${a.effectiveScorePct.toFixed(1)}%) · ${ov.label}`,
          statusLabel: a.status,
          photo: ov,
          capturedAtMs: new Date(ov.capturedAt || a.submittedAt).getTime(),
        });
      }

      if (a.criticalGatePhotoId) {
        const gp = photos[a.criticalGatePhotoId];
        if (gp) {
          items.push({
            entryKey: `aud-gate-${a.id}`,
            sourceKind: 'AUDIT',
            photoStageLabel: 'Critical Gate',
            recordId: a.id,
            zoneId: a.zoneId,
            subLineCode: a.subLineCode,
            shift: a.shift,
            category: 'CRITICAL_GATE',
            categoryLabel: getCategoryLabel('CRITICAL_GATE'),
            capturedBy: a.auditorName,
            summary: a.criticalGateNote || ZONE_MAP[a.zoneId].criticalGateTitle,
            statusLabel: a.criticalGatePassed ? 'PASS' : 'FAIL',
            photo: gp,
            capturedAtMs: new Date(gp.capturedAt || a.submittedAt).getTime(),
          });
        }
      }

      for (const scoreItem of a.items) {
        if (!scoreItem.photoId) continue;
        const ip = photos[scoreItem.photoId];
        if (!ip) continue;
        items.push({
          entryKey: `aud-item-${a.id}-${scoreItem.category}`,
          sourceKind: 'AUDIT',
          photoStageLabel: `Audit Score ${scoreItem.score}/5`,
          recordId: a.id,
          zoneId: a.zoneId,
          subLineCode: a.subLineCode,
          shift: a.shift,
          category: scoreItem.category,
          categoryLabel: getCategoryLabel(scoreItem.category),
          capturedBy: a.auditorName,
          summary: scoreItem.note || ip.label,
          statusLabel: scoreItem.score < 4 ? 'DEVIATION' : 'PASS',
          photo: ip,
          capturedAtMs: new Date(ip.capturedAt || a.submittedAt).getTime(),
        });
      }
    }

    for (const c of capas) {
      if (shiftFilter !== 'ALL' && c.shift !== shiftFilter) continue;
      const bp = photos[c.beforePhotoId];
      if (bp) {
        items.push({
          entryKey: `capa-before-${c.id}`,
          sourceKind: 'CAPA',
          photoStageLabel: 'CAPA Before',
          recordId: c.id,
          zoneId: c.zoneId,
          subLineCode: c.subLineCode,
          shift: c.shift,
          category: c.category,
          categoryLabel: c.categoryLabel || getCategoryLabel(c.category),
          capturedBy: c.initiatorName,
          summary: c.description,
          statusLabel: c.status,
          photo: bp,
          capturedAtMs: new Date(bp.capturedAt || c.createdAt).getTime(),
        });
      }

      if (c.afterPhotoId) {
        const ap = photos[c.afterPhotoId];
        if (ap) {
          items.push({
            entryKey: `capa-after-${c.id}`,
            sourceKind: 'CAPA',
            photoStageLabel: 'CAPA After',
            recordId: c.id,
            zoneId: c.zoneId,
            subLineCode: c.subLineCode,
            shift: c.shift,
            category: c.category,
            categoryLabel: c.categoryLabel || getCategoryLabel(c.category),
            capturedBy: c.closedBy || c.assignedOwner,
            summary: c.closureNotes || c.description,
            statusLabel: c.status,
            photo: ap,
            capturedAtMs: new Date(ap.capturedAt || c.afterSubmittedAt || c.createdAt).getTime(),
          });
        }
      }
    }

    for (const o of dateOverrides) {
      const cp = photos[o.counterPhotoId];
      if (!cp) continue;
      const cat: FiveSCategory = o.categoryFlagged || 'SHINE';
      items.push({
        entryKey: `gemba-${o.id}`,
        sourceKind: 'GEMBA',
        photoStageLabel: 'Gemba Walk',
        recordId: o.id,
        zoneId: o.zoneId,
        subLineCode: o.subLineCode || ZONE_MAP[o.zoneId].shortName,
        shift: o.shift,
        category: cat,
        categoryLabel: getCategoryLabel(cat),
        capturedBy: o.plantHeadName,
        summary: o.remarks,
        statusLabel: o.outcome === 'MISMATCH_PENALTY' ? 'FAIL' : 'PASS',
        photo: cp,
        capturedAtMs: new Date(cp.capturedAt || o.createdAt).getTime(),
      });
    }

    return items;
  }, [dateAudits, capas, dateOverrides, photos, shiftFilter]);

  const filteredEvidencePhotos = useMemo(() => {
    const zoneOrder: Record<ZoneId, number> = { MF1: 1, MF2: 2, MF3: 3, MACH: 4 };
    const catOrder: Record<'OVERVIEW' | FiveSCategory, number> = {
      OVERVIEW: 0,
      CRITICAL_GATE: 1,
      SORT: 2,
      SET_IN_ORDER: 3,
      SHINE: 4,
      STANDARDIZE: 5,
      SUSTAIN: 6,
    };

    return allEvidencePhotos
      .filter((item) => {
        if (evidenceZoneFilter !== 'ALL' && item.zoneId !== evidenceZoneFilter) return false;
        if (evidenceCategoryFilter !== 'ALL' && item.category !== evidenceCategoryFilter) return false;
        return true;
      })
      .sort((a, b) => {
        if (evidenceSortBy === 'ZONE_CATEGORY') {
          const zDiff = zoneOrder[a.zoneId] - zoneOrder[b.zoneId];
          if (zDiff !== 0) return zDiff;
          const cDiff = catOrder[a.category] - catOrder[b.category];
          if (cDiff !== 0) return cDiff;
          return b.capturedAtMs - a.capturedAtMs;
        }
        if (evidenceSortBy === 'CATEGORY_ZONE') {
          const cDiff = catOrder[a.category] - catOrder[b.category];
          if (cDiff !== 0) return cDiff;
          const zDiff = zoneOrder[a.zoneId] - zoneOrder[b.zoneId];
          if (zDiff !== 0) return zDiff;
          return b.capturedAtMs - a.capturedAtMs;
        }
        return b.capturedAtMs - a.capturedAtMs;
      });
  }, [allEvidencePhotos, evidenceZoneFilter, evidenceCategoryFilter, evidenceSortBy]);

  const criticalGateFailures = useMemo(() => {
    const map = new Map<string, AuditRecord>();
    const sorted = [...dateAudits].sort(
      (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
    );
    for (const a of sorted) {
      if (!map.has(a.subLineCode)) map.set(a.subLineCode, a);
    }
    return Array.from(map.values()).filter((a) => !a.criticalGatePassed);
  }, [dateAudits]);

  const zoneSummaryRows = useMemo(() => {
    return PRODUCTION_ZONES.map((zone) => {
      const zAudits = dateAudits.filter((a) => a.zoneId === zone.id);
      const zCapas = capas.filter((c) => c.zoneId === zone.id);
      const zOverrides = dateOverrides.filter((o) => o.zoneId === zone.id && o.outcome === 'MISMATCH_PENALTY');
      const gateFailed = zAudits.some((a) => !a.criticalGatePassed);

      const avgAudit = zAudits.length
        ? Number((zAudits.reduce((s, a) => s + a.effectiveScorePct, 0) / zAudits.length).toFixed(1))
        : null;
      const avgTat = zCapas.length
        ? Math.round(zCapas.reduce((s, c) => s + computeTicketTat(c).tatMark, 0) / zCapas.length)
        : 100;
      const combined = avgAudit !== null ? Number((avgAudit * 0.7 + avgTat * 0.3).toFixed(1)) : null;

      const status =
        combined === null
          ? 'PENDING'
          : gateFailed || combined < 75
            ? 'RED'
            : combined >= 90
              ? 'GREEN'
              : 'AMBER';

      return {
        zone,
        auditCount: zAudits.length,
        plannedCount: zAudits.filter((a) => a.auditType === 'PLANNED').length,
        randomCount: zAudits.filter((a) => a.auditType === 'RANDOM').length,
        avgAudit,
        avgTat,
        combined,
        gateFailed,
        pendingClosure: zCapas.filter((c) => c.status === 'OPEN_PENDING_CLOSURE').length,
        pendingVerify: zCapas.filter((c) => c.status === 'PENDING_VERIFICATION').length,
        escalated: zCapas.filter((c) => c.status === 'ESCALATED_TO_MANAGER').length,
        mismatches: zOverrides.length,
        status: status as 'GREEN' | 'AMBER' | 'RED' | 'PENDING',
      };
    });
  }, [dateAudits, capas, dateOverrides]);

  const validZoneScores = zoneSummaryRows.filter((r) => r.combined !== null);
  const overallPlantScore = validZoneScores.length
    ? Number((validZoneScores.reduce((s, r) => s + (r.combined || 0), 0) / validZoneScores.length).toFixed(1))
    : 0;
  const plannedAuditsToday = dateAudits.filter((a) => a.auditType === 'PLANNED').length;
  const randomAuditsToday = dateAudits.filter((a) => a.auditType === 'RANDOM').length;
  const totalPlannedMtd = schedules.reduce((s, p) => s + p.plannedCountThisMonth, 0);
  const totalCompMtd = schedules.reduce((s, p) => s + p.completedCountThisMonth, 0);
  const plannedAdherencePct = totalPlannedMtd > 0 ? Math.round((totalCompMtd / totalPlannedMtd) * 100) : 100;

  const pendingClosureTotal = capas.filter((c) => c.status === 'OPEN_PENDING_CLOSURE').length;
  const pendingVerifyTotal = capas.filter((c) => c.status === 'PENDING_VERIFICATION').length;
  const escalatedTotal = capas.filter((c) => c.status === 'ESCALATED_TO_MANAGER').length;
  const overdueCapasCount = capas.filter((c) => computeTicketTat(c).isOverdue).length;
  const avgTatMark = capas.length
    ? Math.round(capas.reduce((s, c) => s + computeTicketTat(c).tatMark, 0) / capas.length)
    : 100;

  return (
    <div className="space-y-3 pb-16 sm:pb-4">
      {/* CRITICAL ZERO-TOLERANCE RED ALERT BANNERS */}
      {criticalGateFailures.map((failAudit) => {
        const z = ZONE_MAP[failAudit.zoneId];
        const photo = photos[failAudit.criticalGatePhotoId || failAudit.overviewPhotoId];
        return (
          <div
            key={failAudit.id}
            className="esd-alert-pulse rounded-md border-2 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3"
            style={{ backgroundColor: 'rgba(217, 56, 41, 0.12)', borderColor: 'var(--red)' }}
            role="alert"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <AlertOctagon className="w-6 h-6 shrink-0 mt-0.5" style={{ color: 'var(--red)' }} />
              <div className="min-w-0">
                <div className="text-[12.5px] font-black uppercase" style={{ color: 'var(--red)' }}>
                  {z.criticalFailureBanner} ({failAudit.subLineCode})
                </div>
                <div className="text-[11px] font-bold">
                  {z.name} · Shift {failAudit.shift} · Initiator: {failAudit.auditorName} ·{' '}
                  {failAudit.criticalGateNote || z.criticalGateQuestion}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {photo && (
                <button
                  type="button"
                  onClick={() => onInspectPhoto(photo.dataUrl, z.criticalFailureBanner, `${failAudit.subLineCode} · ${photo.displayTimestamp}`)}
                  className="min-h-[36px] px-3 py-1 rounded text-[10.5px] font-extrabold text-white cursor-pointer"
                  style={{ backgroundColor: 'var(--red)' }}
                >
                  Inspect Photo
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigateTab('CAPA')}
                className="min-h-[36px] px-3 py-1 rounded text-[10.5px] font-extrabold border cursor-pointer"
                style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--red)', color: 'var(--red)' }}
              >
                Open Stop-Station CAPA
              </button>
            </div>
          </div>
        );
      })}

      {/* HERO VISUAL SECTION RIGHT AT TOP — EXACT ATTACHMENT 1 & 2 PROMINENCE */}
      <PlantVisualAnalytics
        audits={dateAudits}
        capas={capas}
        selectedDate={selectedDate}
        activeView={chartView}
        onChangeView={onChangeChartView}
        onSelectSubLine={(zId, subCode) => onStartAuditForSubLine(zId, subCode)}
        onExportCsv={onExportCsv}
      />

      {/* COMPACT 6-COLUMN EXECUTIVE KPI RIBBON */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2">
        <div className="mis-panel p-2.5" style={{ borderTop: '3px solid var(--blue)' }}>
          <div className="text-[9.5px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>
            Plant 5S + TAT Score
          </div>
          <div className="mt-0.5 flex items-baseline justify-between">
            <span
              className="text-[19px] font-black tabular-nums"
              style={{ color: overallPlantScore >= 90 ? 'var(--green)' : overallPlantScore >= 75 ? 'var(--amber)' : 'var(--red)' }}
            >
              {overallPlantScore}%
            </span>
            <span className="text-[9.5px] font-bold" style={{ color: 'var(--text-muted)' }}>Target ≥90%</span>
          </div>
        </div>

        <div className="mis-panel p-2.5" style={{ borderTop: '3px solid var(--cyan)' }}>
          <div className="text-[9.5px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>
            Audits Today (Plan/Rnd)
          </div>
          <div className="mt-0.5 flex items-baseline justify-between">
            <span className="text-[19px] font-black tabular-nums">{dateAudits.length}</span>
            <span className="text-[10px] font-extrabold tabular-nums" style={{ color: 'var(--blue)' }}>
              P:{plannedAuditsToday} · R:{randomAuditsToday}
            </span>
          </div>
        </div>

        <div className="mis-panel p-2.5 cursor-pointer" style={{ borderTop: '3px solid var(--green)' }} onClick={() => onNavigateTab('PLANNED')}>
          <div className="text-[9.5px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>
            Planned Adherence
          </div>
          <div className="mt-0.5 flex items-baseline justify-between">
            <span className="text-[19px] font-black tabular-nums" style={{ color: 'var(--green)' }}>
              {plannedAdherencePct}%
            </span>
            <span className="text-[9.5px] font-bold tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {schedules.filter((s) => s.status === 'OVERDUE').length} Overdue
            </span>
          </div>
        </div>

        <div className="mis-panel p-2.5 cursor-pointer" style={{ borderTop: '3px solid var(--orange)' }} onClick={() => onNavigateTab('CAPA')}>
          <div className="text-[9.5px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>
            With MF Shift TL
          </div>
          <div className="mt-0.5 flex items-baseline justify-between">
            <span className="text-[19px] font-black tabular-nums" style={{ color: pendingClosureTotal > 0 ? 'var(--orange)' : 'var(--green)' }}>
              {pendingClosureTotal}
            </span>
            <span className="text-[9.5px] font-extrabold" style={{ color: overdueCapasCount > 0 ? 'var(--red)' : 'var(--text-muted)' }}>
              {overdueCapasCount} Overdue
            </span>
          </div>
        </div>

        <div className="mis-panel p-2.5 cursor-pointer" style={{ borderTop: '3px solid var(--purple)' }} onClick={() => onNavigateTab('CAPA')}>
          <div className="text-[9.5px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>
            Shift Sup Verify / Escalated
          </div>
          <div className="mt-0.5 flex items-baseline justify-between">
            <span className="text-[19px] font-black tabular-nums" style={{ color: 'var(--blue)' }}>
              {pendingVerifyTotal}
            </span>
            <span className="text-[9.5px] font-extrabold" style={{ color: escalatedTotal > 0 ? 'var(--red)' : 'var(--text-muted)' }}>
              {escalatedTotal} Escalated
            </span>
          </div>
        </div>

        <div className="mis-panel p-2.5" style={{ borderTop: '3px solid var(--green)' }}>
          <div className="text-[9.5px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>
            Avg TAT Mark
          </div>
          <div className="mt-0.5 flex items-baseline justify-between">
            <span className="text-[19px] font-black tabular-nums" style={{ color: avgTatMark >= 85 ? 'var(--green)' : 'var(--amber)' }}>
              {avgTatMark}/100
            </span>
            <span className="text-[9.5px] font-bold" style={{ color: 'var(--text-muted)' }}>SLA Score</span>
          </div>
        </div>
      </div>

      {/* MINIFACTORY AUDIT SCORE DISTRIBUTION HEAT MAP (Always visible on Plant Floor Dashboard) */}
      {chartView !== 'HEAT_MAP' && (
        <section className="mis-panel p-3">
          <MinifactoryHeatMap
            audits={dateAudits}
            capas={capas}
            onSelectSubLine={(zId, subCode) => onStartAuditForSubLine(zId, subCode)}
            compact
          />
        </section>
      )}

      {/* TABULAR ZONE PERFORMANCE & GEMBA OVERRIDE MATRIX */}
      <section className="mis-panel overflow-hidden">
        <div className="mis-panel-header px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-extrabold uppercase">
            Production Zone Rollup & Plant Head Gemba Override Table
          </span>
          <span className="text-[10px] font-semibold" style={{ color: 'var(--text-muted)' }}>
            Combined Mark = 70% 5S Audit + 30% TAT Closure Score
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="mis-table">
            <thead>
              <tr>
                <th>Zone</th>
                <th>Minifactory Manager</th>
                <th className="text-center">Audits (Plan/Rnd)</th>
                <th className="text-right">5S Audit %</th>
                <th className="text-right">TAT Mark</th>
                <th className="text-right">Combined %</th>
                <th className="text-center">TL Open / Sup Verify / Esc</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {zoneSummaryRows.map((r) => (
                <tr key={r.zone.id}>
                  <td className="font-extrabold whitespace-nowrap">
                    {r.zone.name}
                    {r.zone.isEsdZone && (
                      <span className="ml-1.5 px-1.5 py-0.5 rounded text-[8.5px] font-black text-white" style={{ backgroundColor: 'var(--topbar-bg)' }}>
                        ESD
                      </span>
                    )}
                  </td>
                  <td className="text-[10.5px] font-bold whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>{r.zone.mfManager}</td>
                  <td className="text-center tabular-nums font-bold">
                    {r.auditCount} <span className="text-[9.5px]" style={{ color: 'var(--text-muted)' }}>({r.plannedCount}P / {r.randomCount}R)</span>
                  </td>
                  <td className="text-right tabular-nums font-bold">
                    {r.avgAudit !== null ? `${r.avgAudit}%` : '--'}
                    {r.mismatches > 0 && (
                      <span className="ml-1 text-[9.5px] font-extrabold" style={{ color: 'var(--purple)' }}>
                        (-{r.mismatches * 20})
                      </span>
                    )}
                  </td>
                  <td className="text-right tabular-nums font-bold">{r.avgTat}</td>
                  <td
                    className="text-right tabular-nums font-black text-[12px]"
                    style={{
                      color:
                        r.status === 'GREEN'
                          ? 'var(--green)'
                          : r.status === 'AMBER'
                            ? 'var(--amber)'
                            : r.status === 'RED'
                              ? 'var(--red)'
                              : 'var(--text-muted)',
                    }}
                  >
                    {r.combined !== null ? `${r.combined}%` : '--'}
                  </td>
                  <td className="text-center tabular-nums whitespace-nowrap">
                    <span className="font-extrabold" style={{ color: r.pendingClosure > 0 ? 'var(--orange)' : 'var(--green)' }}>
                      {r.pendingClosure}
                    </span>
                    {' / '}
                    <span className="font-bold" style={{ color: 'var(--blue)' }}>
                      {r.pendingVerify}
                    </span>
                    {' / '}
                    <span className="font-black" style={{ color: r.escalated > 0 ? 'var(--red)' : 'var(--text-muted)' }}>
                      {r.escalated}
                    </span>
                  </td>
                  <td>
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenGembaModal(r.zone.id)}
                        className="min-h-[28px] px-2 py-0.5 rounded text-[10px] font-extrabold border inline-flex items-center gap-1 cursor-pointer"
                        style={{
                          backgroundColor: 'rgba(217, 56, 41, 0.08)',
                          borderColor: 'var(--red)',
                          color: 'var(--red)',
                        }}
                      >
                        <ShieldAlert className="w-3 h-3" /> Verify Floor
                      </button>
                      <button
                        type="button"
                        onClick={() => onStartAuditForSubLine(r.zone.id)}
                        className="min-h-[28px] px-2.5 py-0.5 rounded text-[10px] font-extrabold grad-primary inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ClipboardCheck className="w-3 h-3" /> Audit
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* BEFORE-VS-AFTER VISUAL PROOF & TAT TABLE */}
      <section className="mis-panel overflow-hidden">
        <div className="mis-panel-header px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-extrabold uppercase">
            Before-vs-After Visual Proof & TAT Closure Table (09:45 Tier-2 Standup)
          </span>
          <button
            type="button"
            onClick={() => onNavigateTab('CAPA')}
            className="text-[10px] font-extrabold underline cursor-pointer"
            style={{ color: 'var(--blue)' }}
          >
            Open Full CAPA & Owner Queue →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="mis-table">
            <thead>
              <tr>
                <th>Ticket</th>
                <th>Zone / Type</th>
                <th>Issue & Action Taken</th>
                <th>Shift TL → Shift Sup Verifier</th>
                <th className="text-center">Before vs. After</th>
                <th className="text-right">Actual TAT</th>
                <th className="text-center">Stage / TAT</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {capas.slice(0, 8).map((ticket) => {
                const beforePhoto = photos[ticket.beforePhotoId];
                const afterPhoto = ticket.afterPhotoId ? photos[ticket.afterPhotoId] : undefined;
                const tat = computeTicketTat(ticket);
                return (
                  <tr key={ticket.id}>
                    <td className="font-black tabular-nums whitespace-nowrap" style={{ color: 'var(--blue)' }}>
                      {ticket.id}
                    </td>
                    <td className="whitespace-nowrap">
                      <div className="font-extrabold">{ticket.subLineCode} (Sh {ticket.shift})</div>
                      <StatusBadge status={ticket.auditType} />
                    </td>
                    <td className="max-w-[260px]">
                      <div className="text-[11px] font-semibold">{ticket.description}</div>
                      {ticket.closureNotes && (
                        <div className="text-[10px] font-semibold" style={{ color: 'var(--green)' }}>
                          Fix: {ticket.closureNotes}
                        </div>
                      )}
                      {ticket.escalationReason && (
                        <div className="text-[10px] font-bold" style={{ color: 'var(--red)' }}>
                          Escalated to {ticket.mfManagerName.split(' (')[0]} & 5S Coord
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap text-[10.5px]">
                      <div className="font-extrabold">{ticket.assignedOwner.split(' (')[0]}</div>
                      <div style={{ color: 'var(--blue)' }}>Sup: {ticket.verifierName.split(' (')[0]}</div>
                    </td>
                    <td>
                      <div className="flex items-center justify-center gap-1.5">
                        {beforePhoto && (
                          <img
                            src={beforePhoto.dataUrl}
                            alt="Before"
                            referrerPolicy="no-referrer"
                            onClick={() =>
                              onInspectPhoto(beforePhoto.dataUrl, `${ticket.id} · BEFORE`, beforePhoto.displayTimestamp)
                            }
                            className="w-16 h-11 object-cover rounded border cursor-pointer"
                            style={{ borderColor: 'var(--orange)' }}
                          />
                        )}
                        {afterPhoto ? (
                          <img
                            src={afterPhoto.dataUrl}
                            alt="After"
                            referrerPolicy="no-referrer"
                            onClick={() =>
                              onInspectPhoto(afterPhoto.dataUrl, `${ticket.id} · AFTER`, afterPhoto.displayTimestamp)
                            }
                            className="w-16 h-11 object-cover rounded border cursor-pointer"
                            style={{ borderColor: 'var(--green)' }}
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => onOpenCapaClosure(ticket)}
                            className="w-16 h-11 rounded border text-[9px] font-extrabold cursor-pointer"
                            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-card)', color: 'var(--orange)' }}
                          >
                            + After
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="text-right tabular-nums whitespace-nowrap font-black" style={{ color: tat.isOverdue ? 'var(--red)' : 'var(--green)' }}>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {tat.formattedActual}
                      </span>
                      <div className="text-[9px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                        SLA {tat.formattedTarget}
                      </div>
                    </td>
                    <td className="text-center whitespace-nowrap">
                      <div className="mb-0.5"><StatusBadge status={ticket.status} /></div>
                      <div className="text-[10px] font-black tabular-nums">{tat.tatMark} Marks</div>
                    </td>
                    <td className="text-right whitespace-nowrap">
                      {ticket.status === 'OPEN_PENDING_CLOSURE' ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenCapaClosure(ticket)}
                            className="min-h-[28px] px-2 py-0.5 rounded text-[10px] font-extrabold grad-green inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Camera className="w-3 h-3" /> After
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onEscalateCapa(
                                ticket.id,
                                activePerson,
                                `Not closed in Shift ${ticket.shift} — escalated to ${ticket.mfManagerName.split(' (')[0]} & 5S Coordinator.`
                              )
                            }
                            className="min-h-[28px] px-2 py-0.5 rounded text-[9.5px] font-extrabold border inline-flex items-center gap-0.5 cursor-pointer"
                            style={{ borderColor: 'var(--red)', color: 'var(--red)' }}
                            title="Escalate to Minifactory Manager & 5S Coordinator"
                          >
                            <ArrowUpRight className="w-3 h-3" /> Escalate
                          </button>
                        </div>
                      ) : ticket.status === 'PENDING_VERIFICATION' ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onVerifyCapa(ticket.id, 'APPROVED', activePerson)}
                            className="min-h-[28px] px-2 py-0.5 rounded text-[9.5px] font-extrabold grad-primary inline-flex items-center gap-1 cursor-pointer"
                          >
                            <ThumbsUp className="w-3 h-3" /> Sup Verify
                          </button>
                          <button
                            type="button"
                            onClick={() => onVerifyCapa(ticket.id, 'REJECTED', activePerson)}
                            className="min-h-[28px] px-2 py-0.5 rounded text-[9.5px] font-extrabold border inline-flex items-center gap-1 cursor-pointer"
                            style={{ borderColor: 'var(--red)', color: 'var(--red)' }}
                          >
                            <ThumbsDown className="w-3 h-3" />
                          </button>
                        </div>
                      ) : ticket.status === 'ESCALATED_TO_MANAGER' ? (
                        !afterPhoto ? (
                          <button
                            type="button"
                            onClick={() => onOpenCapaClosure(ticket)}
                            className="min-h-[28px] px-2 py-0.5 rounded text-[9.5px] font-extrabold grad-green inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Camera className="w-3 h-3" /> MF Mgr Close
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onVerifyCapa(ticket.id, 'APPROVED', activePerson)}
                            className="min-h-[28px] px-2 py-0.5 rounded text-[9.5px] font-extrabold grad-primary inline-flex items-center gap-1 cursor-pointer"
                          >
                            <ThumbsUp className="w-3 h-3" /> 5S Coord Close
                          </button>
                        )
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold" style={{ color: 'var(--green)' }}>
                          <CheckCircle2 className="w-3.5 h-3.5" /> Closed
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* CAPTURED AUDIT & CAPA EVIDENCE PHOTOS (ZONE & 5S CATEGORY FILTER + SORT) */}
      <section className="mis-panel overflow-hidden">
        <div className="mis-panel-header px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-3.5 h-3.5" style={{ color: 'var(--blue)' }} />
            <span className="text-[11px] font-extrabold uppercase">
              Captured Audit & CAPA Evidence Photos
            </span>
            <span
              className="px-1.5 py-0.5 rounded text-[9.5px] font-black tabular-nums"
              style={{ backgroundColor: 'rgba(54, 85, 143, 0.12)', color: 'var(--blue)' }}
            >
              {filteredEvidencePhotos.length} / {allEvidencePhotos.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[9.5px] font-extrabold uppercase" style={{ color: 'var(--text-muted)' }}>
              <Filter className="w-3 h-3" /> Filter & Sort:
            </span>

            <select
              value={evidenceZoneFilter}
              onChange={(e) => setEvidenceZoneFilter(e.target.value as 'ALL' | ZoneId)}
              aria-label="Filter evidence photos by zone"
              className="h-[26px] px-2 rounded border text-[10px] font-bold cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: evidenceZoneFilter !== 'ALL' ? 'var(--blue)' : 'var(--border)',
                color: 'var(--text-main)',
              }}
            >
              <option value="ALL">All Zones (MF1–MACH)</option>
              {PRODUCTION_ZONES.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.shortName} — {z.name}
                </option>
              ))}
            </select>

            <select
              value={evidenceCategoryFilter}
              onChange={(e) => setEvidenceCategoryFilter(e.target.value as 'ALL' | 'OVERVIEW' | FiveSCategory)}
              aria-label="Filter evidence photos by 5S category"
              className="h-[26px] px-2 rounded border text-[10px] font-bold cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: evidenceCategoryFilter !== 'ALL' ? 'var(--blue)' : 'var(--border)',
                color: 'var(--text-main)',
              }}
            >
              <option value="ALL">All 5S Categories</option>
              <option value="OVERVIEW">Zone Overview</option>
              <option value="CRITICAL_GATE">Critical Gate (Safety/ESD)</option>
              <option value="SORT">1. Sort (Seiri)</option>
              <option value="SET_IN_ORDER">2. Set in Order (Seiton)</option>
              <option value="SHINE">3. Shine (Seiso)</option>
              <option value="STANDARDIZE">4. Standardize (Seiketsu)</option>
              <option value="SUSTAIN">5. Sustain (Shitsuke)</option>
            </select>

            <select
              value={evidenceSortBy}
              onChange={(e) => setEvidenceSortBy(e.target.value as 'NEWEST' | 'ZONE_CATEGORY' | 'CATEGORY_ZONE')}
              aria-label="Sort evidence photos"
              className="h-[26px] px-2 rounded border text-[10px] font-bold cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border)',
                color: 'var(--text-main)',
              }}
            >
              <option value="NEWEST">Sort: Newest First</option>
              <option value="ZONE_CATEGORY">Sort: Zone → 5S Category</option>
              <option value="CATEGORY_ZONE">Sort: 5S Category → Zone</option>
            </select>

            {(evidenceZoneFilter !== 'ALL' || evidenceCategoryFilter !== 'ALL' || evidenceSortBy !== 'NEWEST') && (
              <button
                type="button"
                onClick={() => {
                  setEvidenceZoneFilter('ALL');
                  setEvidenceCategoryFilter('ALL');
                  setEvidenceSortBy('NEWEST');
                }}
                className="h-[26px] px-2 rounded border text-[9.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                style={{ borderColor: 'var(--border)', color: 'var(--text-muted)', backgroundColor: 'var(--bg-panel)' }}
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto max-h-[300px]">
          <table className="mis-table">
            <thead>
              <tr>
                <th>Thumbnail</th>
                <th>Source / Stage</th>
                <th>Zone & 5S Cell</th>
                <th>5S Category</th>
                <th>Captured By</th>
                <th>Watermark Timestamp & Remarks</th>
                <th>Status</th>
                <th className="text-right">Inspect</th>
              </tr>
            </thead>
            <tbody>
              {filteredEvidencePhotos.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-6 text-[11px] font-bold" style={{ color: 'var(--text-muted)' }}>
                    No captured audit or CAPA photos match the selected Zone and 5S Category filters.
                  </td>
                </tr>
              ) : (
                filteredEvidencePhotos.map((item) => {
                  const zoneShort = ZONE_MAP[item.zoneId].shortName;
                  const stageColor =
                    item.photoStageLabel === 'CAPA After'
                      ? 'var(--green)'
                      : item.photoStageLabel === 'CAPA Before'
                        ? 'var(--orange)'
                        : item.sourceKind === 'GEMBA'
                          ? 'var(--purple)'
                          : 'var(--blue)';
                  return (
                    <tr key={item.entryKey}>
                      <td>
                        <img
                          src={item.photo.dataUrl}
                          alt={`${item.subLineCode} ${item.photoStageLabel}`}
                          referrerPolicy="no-referrer"
                          onClick={() =>
                            onInspectPhoto(
                              item.photo.dataUrl,
                              `${item.recordId} · ${item.photoStageLabel} (${item.subLineCode})`,
                              `${item.categoryLabel} · ${item.photo.displayTimestamp}`
                            )
                          }
                          className="w-16 h-10 object-cover rounded border cursor-pointer"
                          style={{ borderColor: stageColor }}
                        />
                      </td>
                      <td className="whitespace-nowrap">
                        <div className="text-[10.5px] font-black" style={{ color: stageColor }}>
                          {item.photoStageLabel}
                        </div>
                        <div className="text-[9.5px] font-bold tabular-nums" style={{ color: 'var(--text-muted)' }}>
                          {item.recordId}
                        </div>
                      </td>
                      <td className="whitespace-nowrap">
                        <div className="font-extrabold">{zoneShort} · {item.subLineCode}</div>
                        <div className="text-[9.5px] font-bold" style={{ color: 'var(--text-muted)' }}>
                          Shift {item.shift}
                        </div>
                      </td>
                      <td className="whitespace-nowrap">
                        <span
                          className="px-1.5 py-0.5 rounded text-[9.5px] font-extrabold border inline-block"
                          style={{
                            backgroundColor:
                              item.category === 'CRITICAL_GATE'
                                ? 'rgba(217, 56, 41, 0.12)'
                                : item.category === 'OVERVIEW'
                                  ? 'rgba(54, 85, 143, 0.12)'
                                  : 'rgba(139, 92, 246, 0.10)',
                            borderColor:
                              item.category === 'CRITICAL_GATE'
                                ? 'var(--red)'
                                : item.category === 'OVERVIEW'
                                  ? 'var(--blue)'
                                  : 'var(--purple)',
                            color:
                              item.category === 'CRITICAL_GATE'
                                ? 'var(--red)'
                                : item.category === 'OVERVIEW'
                                  ? 'var(--blue)'
                                  : 'var(--purple)',
                          }}
                        >
                          {item.categoryLabel}
                        </span>
                      </td>
                      <td className="whitespace-nowrap text-[10.5px] font-bold">
                        {item.capturedBy.split(' (')[0]}
                      </td>
                      <td className="max-w-[260px]">
                        <div className="text-[10.5px] font-semibold truncate" title={item.summary}>
                          {item.summary}
                        </div>
                        <div className="text-[9.5px] tabular-nums font-bold" style={{ color: 'var(--text-muted)' }}>
                          {item.photo.displayTimestamp}
                        </div>
                      </td>
                      <td className="whitespace-nowrap">
                        <StatusBadge status={item.statusLabel} />
                      </td>
                      <td className="text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            onInspectPhoto(
                              item.photo.dataUrl,
                              `${item.recordId} · ${item.photoStageLabel} (${item.subLineCode})`,
                              `${item.categoryLabel} · ${item.photo.displayTimestamp}`
                            )
                          }
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer"
                          style={{ borderColor: 'var(--border)', color: 'var(--blue)' }}
                        >
                          <Eye className="w-3 h-3" /> View
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* MASTER AUDIT LEDGER TABLE */}
      <section className="mis-panel overflow-hidden">
        <div className="mis-panel-header px-3 py-2 flex items-center justify-between">
          <span className="text-[11px] font-extrabold uppercase">
            Daily Shift Audit Ledger ({dateAudits.length} Cells Audited)
          </span>
          <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
            Planned & Random Audits
          </span>
        </div>
        <div className="overflow-x-auto max-h-[260px]">
          <table className="mis-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Audit ID</th>
                <th>Type</th>
                <th>5S Cell</th>
                <th>Shift</th>
                <th>Auditor / Initiator</th>
                <th>MF Shift TL</th>
                <th>Shift Sup Verifier</th>
                <th>Gate</th>
                <th className="text-right">Score %</th>
                <th>Status</th>
                <th className="text-right">Photo</th>
              </tr>
            </thead>
            <tbody>
              {dateAudits.map((a) => {
                const ov = photos[a.overviewPhotoId];
                return (
                  <tr key={a.id}>
                    <td className="tabular-nums whitespace-nowrap">
                      {new Date(a.submittedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="font-bold tabular-nums whitespace-nowrap">{a.id}</td>
                    <td><StatusBadge status={a.auditType} /></td>
                    <td className="font-extrabold whitespace-nowrap">{a.subLineCode}</td>
                    <td className="whitespace-nowrap">Sh {a.shift}</td>
                    <td className="whitespace-nowrap">{a.auditorName.split(' (')[0]}</td>
                    <td className="whitespace-nowrap">{a.responsiblePerson.split(' (')[0]}</td>
                    <td className="whitespace-nowrap text-[10px]" style={{ color: 'var(--blue)' }}>
                      {(a.verifierName || '').split(' (')[0] || `Shift ${a.shift} Sup`}
                    </td>
                    <td><StatusBadge status={a.criticalGatePassed ? 'PASS' : 'FAIL'} /></td>
                    <td className="text-right tabular-nums font-black">{a.effectiveScorePct.toFixed(1)}%</td>
                    <td><StatusBadge status={a.status} /></td>
                    <td className="text-right">
                      {ov && (
                        <button
                          type="button"
                          onClick={() => onInspectPhoto(ov.dataUrl, `${a.subLineCode} Overview`, ov.displayTimestamp)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer"
                          style={{ borderColor: 'var(--border)', color: 'var(--blue)' }}
                        >
                          <Eye className="w-3 h-3" /> View
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
