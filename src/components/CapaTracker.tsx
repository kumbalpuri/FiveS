import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Camera,
  CheckCircle2,
  Clock,
  Filter,
  ShieldAlert,
  ThumbsDown,
  ThumbsUp,
  UserCheck,
  X,
} from 'lucide-react';
import { CapaTicket, CapaWorkflowStatus, CapturedPhoto, ZoneId } from '../types/audit';
import {
  computeTicketTat,
  COORDINATOR_5S_OWNER,
  formatDurationMinutes,
  getUserRoleMeta,
  PLANT_PERSONNEL,
  ZONE_MAP,
} from '../data/zones';
import { StatusBadge } from './StatusBadge';

interface CapaTrackerProps {
  capas: CapaTicket[];
  photos: Record<string, CapturedPhoto>;
  activePerson: string;
  onOpenCapaClosure: (ticket: CapaTicket) => void;
  onVerifyCapa: (ticketId: string, verdict: 'APPROVED' | 'REJECTED', verifierName: string) => void;
  onEscalateCapa: (ticketId: string, escalatedBy: string, reason: string) => void;
  onInspectPhoto: (src: string, title: string, subtitle?: string) => void;
}

export const CapaTracker: React.FC<CapaTrackerProps> = ({
  capas,
  photos,
  activePerson,
  onOpenCapaClosure,
  onVerifyCapa,
  onEscalateCapa,
  onInspectPhoto,
}) => {
  const [statusFilter, setStatusFilter] = useState<'ALL' | CapaWorkflowStatus | 'OVERDUE'>('ALL');
  const [zoneFilter, setZoneFilter] = useState<ZoneId | 'ALL'>('ALL');
  const [ownerFilter, setOwnerFilter] = useState<string>('ALL');
  const [quickFilterMode, setQuickFilterMode] = useState<
    'ALL' | 'MY_PENDING_CLOSURE' | 'MY_VERIFICATIONS' | 'ESCALATED'
  >('ALL');

  const [escalatingTicket, setEscalatingTicket] = useState<CapaTicket | null>(null);
  const [escalationReason, setEscalationReason] = useState<string>(
    'Not closed within shift window by Team Leader — escalating to Minifactory Manager & 5S Coordinator.'
  );

  const userMeta = getUserRoleMeta(activePerson);
  const isCoordinatorOrPlantHead =
    userMeta.role === 'COORDINATOR_5S' || userMeta.role === 'PLANT_HEAD';

  const myPendingClosures = useMemo(
    () =>
      capas.filter(
        (c) =>
          (c.status === 'OPEN_PENDING_CLOSURE' && c.assignedOwner === activePerson) ||
          (c.status === 'ESCALATED_TO_MANAGER' &&
            (c.mfManagerName === activePerson || c.assignedOwner === activePerson))
      ),
    [capas, activePerson]
  );

  const myPendingVerifications = useMemo(
    () =>
      capas.filter((c) => {
        if (c.status === 'PENDING_VERIFICATION') {
          return (
            c.verifierName === activePerson ||
            isCoordinatorOrPlantHead
          );
        }
        if (c.status === 'ESCALATED_TO_MANAGER' && c.afterPhotoId && isCoordinatorOrPlantHead) {
          return true;
        }
        return false;
      }),
    [capas, activePerson, isCoordinatorOrPlantHead]
  );

  const escalatedTickets = useMemo(
    () => capas.filter((c) => c.status === 'ESCALATED_TO_MANAGER'),
    [capas]
  );

  // Per-Team Leader & MF Manager Closure + TAT Accountability Table
  const ownerSummary = useMemo(() => {
    const map = new Map<
      string,
      {
        owner: string;
        mfManager: string;
        pendingClosure: number;
        awaitingVerify: number;
        escalated: number;
        verifiedClosed: number;
        overdue: number;
        totalTatMins: number;
        tatCount: number;
        totalTatMarks: number;
      }
    >();

    for (const c of capas) {
      const tat = computeTicketTat(c);
      const row = map.get(c.assignedOwner) || {
        owner: c.assignedOwner,
        mfManager: c.mfManagerName,
        pendingClosure: 0,
        awaitingVerify: 0,
        escalated: 0,
        verifiedClosed: 0,
        overdue: 0,
        totalTatMins: 0,
        tatCount: 0,
        totalTatMarks: 0,
      };

      if (c.status === 'OPEN_PENDING_CLOSURE') row.pendingClosure += 1;
      if (c.status === 'PENDING_VERIFICATION') row.awaitingVerify += 1;
      if (c.status === 'ESCALATED_TO_MANAGER') row.escalated += 1;
      if (c.status === 'VERIFIED_CLOSED') row.verifiedClosed += 1;
      if (tat.isOverdue) row.overdue += 1;
      row.totalTatMins += tat.actualMinutes;
      row.tatCount += 1;
      row.totalTatMarks += tat.tatMark;
      map.set(c.assignedOwner, row);
    }

    return Array.from(map.values()).sort(
      (a, b) =>
        b.escalated - a.escalated ||
        b.pendingClosure - a.pendingClosure ||
        a.totalTatMarks - b.totalTatMarks
    );
  }, [capas]);

  const filtered = useMemo(() => {
    return capas
      .filter((c) => (zoneFilter === 'ALL' ? true : c.zoneId === zoneFilter))
      .filter((c) => (ownerFilter === 'ALL' ? true : c.assignedOwner === ownerFilter))
      .filter((c) => {
        if (quickFilterMode === 'MY_PENDING_CLOSURE') {
          return (
            (c.status === 'OPEN_PENDING_CLOSURE' && c.assignedOwner === activePerson) ||
            (c.status === 'ESCALATED_TO_MANAGER' &&
              (c.mfManagerName === activePerson || c.assignedOwner === activePerson))
          );
        }
        if (quickFilterMode === 'MY_VERIFICATIONS') {
          return (
            (c.status === 'PENDING_VERIFICATION' &&
              (c.verifierName === activePerson || isCoordinatorOrPlantHead)) ||
            (c.status === 'ESCALATED_TO_MANAGER' && isCoordinatorOrPlantHead)
          );
        }
        if (quickFilterMode === 'ESCALATED') {
          return c.status === 'ESCALATED_TO_MANAGER';
        }
        return true;
      })
      .filter((c) => {
        if (statusFilter === 'ALL') return true;
        if (statusFilter === 'OVERDUE') return computeTicketTat(c).isOverdue;
        return c.status === statusFilter;
      })
      .sort((a, b) => {
        const rank: Record<CapaWorkflowStatus, number> = {
          ESCALATED_TO_MANAGER: 0,
          OPEN_PENDING_CLOSURE: 1,
          PENDING_VERIFICATION: 2,
          VERIFIED_CLOSED: 3,
        };
        if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status];
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [capas, zoneFilter, ownerFilter, quickFilterMode, statusFilter, activePerson, isCoordinatorOrPlantHead]);

  const avgTatMark = capas.length
    ? Math.round(capas.reduce((s, c) => s + computeTicketTat(c).tatMark, 0) / capas.length)
    : 100;

  const handleOpenEscalateModal = (ticket: CapaTicket) => {
    setEscalatingTicket(ticket);
    setEscalationReason(
      `Not closed in Shift ${ticket.shift} by ${ticket.assignedOwner.split(' (')[0]} — escalated to ${ticket.mfManagerName.split(' (')[0]} & 5S Coordinator.`
    );
  };

  const handleSubmitEscalation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!escalatingTicket || escalationReason.trim().length < 5) return;
    onEscalateCapa(escalatingTicket.id, activePerson, escalationReason.trim());
    setEscalatingTicket(null);
  };

  return (
    <div className="space-y-3 pb-16 sm:pb-4">
      {/* PLANT 5S GOVERNANCE CHAIN HEADER */}
      <div className="mis-panel px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
        <div className="flex flex-wrap items-center gap-1.5 font-extrabold">
          <span className="uppercase" style={{ color: 'var(--navy)' }}>
            Plant 5S Escalation Flow:
          </span>
          <span className="px-2 py-0.5 rounded bg-blue-600/12 text-blue-700">
            1. Planned Auditor / Random Initiator
          </span>
          <span>→</span>
          <span className="px-2 py-0.5 rounded bg-orange-600/12 text-orange-700">
            2. MF Shift Team Leader (Close w/ After Photo)
          </span>
          <span>→</span>
          <span className="px-2 py-0.5 rounded bg-emerald-600/12 text-emerald-700">
            3. Shift Supervisor (Verify in Shift / Escalate)
          </span>
          <span>→</span>
          <span className="px-2 py-0.5 rounded bg-red-600/12 text-red-700">
            4. MF Manager & 5S Coordinator (App Owner)
          </span>
        </div>
        <div className="font-bold text-[10px]" style={{ color: 'var(--text-muted)' }}>
          App Owner: <strong style={{ color: 'var(--navy)' }}>{COORDINATOR_5S_OWNER.split(' (')[0]}</strong>
        </div>
      </div>

      {/* ACTIVE USER PERSONAL GOVERNANCE QUEUE BANNER */}
      <div
        className="mis-panel p-3 flex flex-wrap items-center justify-between gap-3"
        style={{ borderLeft: '4px solid var(--blue)', backgroundColor: 'var(--blue-soft)' }}
      >
        <div className="space-y-0.5">
          <div className="text-[10px] font-extrabold uppercase tracking-wider" style={{ color: 'var(--blue)' }}>
            Active Role: {userMeta.roleLabel} — {activePerson}
          </div>
          <div className="text-[12px] font-bold">
            Pending Closure (TL / MF Mgr):{' '}
            <span className="font-black tabular-nums" style={{ color: myPendingClosures.length > 0 ? 'var(--red)' : 'var(--green)' }}>
              {myPendingClosures.length}
            </span>{' '}
            · Shift Supervisor / 5S Coord Verifications:{' '}
            <span className="font-black tabular-nums" style={{ color: 'var(--blue)' }}>
              {myPendingVerifications.length}
            </span>{' '}
            · Escalated to MF Manager & 5S Coord:{' '}
            <span className="font-black tabular-nums" style={{ color: escalatedTickets.length > 0 ? 'var(--red)' : 'var(--green)' }}>
              {escalatedTickets.length}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setQuickFilterMode(quickFilterMode === 'MY_PENDING_CLOSURE' ? 'ALL' : 'MY_PENDING_CLOSURE')}
            className="min-h-[34px] px-3 py-1 rounded text-[10.5px] font-extrabold border cursor-pointer"
            style={{
              backgroundColor: quickFilterMode === 'MY_PENDING_CLOSURE' ? 'var(--orange)' : 'var(--bg-panel)',
              borderColor: 'var(--orange)',
              color: quickFilterMode === 'MY_PENDING_CLOSURE' ? '#ffffff' : 'var(--orange)',
            }}
          >
            My Pending Closures ({myPendingClosures.length})
          </button>
          <button
            type="button"
            onClick={() => setQuickFilterMode(quickFilterMode === 'MY_VERIFICATIONS' ? 'ALL' : 'MY_VERIFICATIONS')}
            className="min-h-[34px] px-3 py-1 rounded text-[10.5px] font-extrabold border cursor-pointer"
            style={{
              backgroundColor: quickFilterMode === 'MY_VERIFICATIONS' ? 'var(--blue)' : 'var(--bg-panel)',
              borderColor: 'var(--blue)',
              color: quickFilterMode === 'MY_VERIFICATIONS' ? '#ffffff' : 'var(--blue)',
            }}
          >
            My Verifications ({myPendingVerifications.length})
          </button>
          <button
            type="button"
            onClick={() => setQuickFilterMode(quickFilterMode === 'ESCALATED' ? 'ALL' : 'ESCALATED')}
            className="min-h-[34px] px-3 py-1 rounded text-[10.5px] font-extrabold border cursor-pointer"
            style={{
              backgroundColor: quickFilterMode === 'ESCALATED' ? 'var(--red)' : 'var(--bg-panel)',
              borderColor: 'var(--red)',
              color: quickFilterMode === 'ESCALATED' ? '#ffffff' : 'var(--red)',
            }}
          >
            Escalated ({escalatedTickets.length})
          </button>
          {quickFilterMode !== 'ALL' && (
            <button
              type="button"
              onClick={() => setQuickFilterMode('ALL')}
              className="min-h-[34px] px-2.5 py-1 rounded text-[10px] font-bold border cursor-pointer"
              style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border)', color: 'var(--text-muted)' }}
            >
              Show All
            </button>
          )}
        </div>
      </div>

      {/* ESCALATED POINTS — 5S COORDINATOR & MINIFACTORY MANAGER OVERSIGHT TABLE */}
      {escalatedTickets.length > 0 && (
        <section
          className="mis-panel overflow-hidden"
          style={{ borderTop: '3px solid var(--red)' }}
        >
          <div className="mis-panel-header px-3 py-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4" style={{ color: 'var(--red)' }} />
              <span className="text-[11px] font-extrabold uppercase" style={{ color: 'var(--red)' }}>
                Escalated to Minifactory Manager & 5S Coordinator ({escalatedTickets.length} Open Escalation)
              </span>
            </div>
            <span className="text-[10px] font-bold" style={{ color: 'var(--text-muted)' }}>
              5S Coordinator ensures 100% closure by respective Minifactory Manager
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="mis-table">
              <thead>
                <tr>
                  <th>Ticket</th>
                  <th>Zone / Line</th>
                  <th>Shift Sup (Escalated By)</th>
                  <th>Minifactory Manager (Closure Owner)</th>
                  <th>5S Coordinator (App Owner)</th>
                  <th>Escalation Reason & Proof</th>
                  <th className="text-right">Manager / Coordinator Action</th>
                </tr>
              </thead>
              <tbody>
                {escalatedTickets.map((ticket) => {
                  const afterPhoto = ticket.afterPhotoId ? photos[ticket.afterPhotoId] : undefined;
                  return (
                    <tr key={ticket.id} style={{ backgroundColor: 'rgba(220, 38, 38, 0.05)' }}>
                      <td className="font-black tabular-nums whitespace-nowrap" style={{ color: 'var(--red)' }}>
                        {ticket.id}
                        <div className="text-[9px]" style={{ color: 'var(--text-muted)' }}>
                          Shift {ticket.shift}
                        </div>
                      </td>
                      <td className="whitespace-nowrap font-extrabold">
                        {ticket.subLineCode} ({ZONE_MAP[ticket.zoneId].shortName})
                      </td>
                      <td className="whitespace-nowrap font-bold">
                        {(ticket.escalatedBy || ticket.verifierName).split(' (')[0]}
                      </td>
                      <td className="whitespace-nowrap font-black" style={{ color: 'var(--red)' }}>
                        {ticket.mfManagerName}
                      </td>
                      <td className="whitespace-nowrap font-bold" style={{ color: 'var(--navy)' }}>
                        {ticket.coordinatorName.split(' (')[0]}
                      </td>
                      <td className="max-w-[280px] text-[10.5px]">
                        <div className="font-bold">{ticket.description}</div>
                        {ticket.escalationReason && (
                          <div className="text-[10px] font-semibold" style={{ color: 'var(--red)' }}>
                            {ticket.escalationReason}
                          </div>
                        )}
                      </td>
                      <td className="text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {!afterPhoto ? (
                            <button
                              type="button"
                              onClick={() => onOpenCapaClosure(ticket)}
                              className="min-h-[30px] px-2.5 py-1 rounded text-[10px] font-extrabold grad-green inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Camera className="w-3.5 h-3.5" /> MF Mgr Upload After Photo
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onVerifyCapa(ticket.id, 'APPROVED', activePerson)}
                              className="min-h-[30px] px-2.5 py-1 rounded text-[10px] font-extrabold grad-primary inline-flex items-center gap-1 cursor-pointer"
                            >
                              <ThumbsUp className="w-3.5 h-3.5" /> 5S Coord Verify & Close
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAT MARKING FORMULA LEGEND */}
      <div className="mis-panel px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
        <div className="font-extrabold uppercase" style={{ color: 'var(--navy)' }}>
          TAT-Based Marking Formula:
        </div>
        <div className="flex flex-wrap items-center gap-2 font-bold">
          <span style={{ color: 'var(--green)' }}>≤50% Target TAT = 100 Marks (+2 Bonus)</span>
          <span>·</span>
          <span style={{ color: 'var(--cyan)' }}>≤100% Target = 90 Marks</span>
          <span>·</span>
          <span style={{ color: 'var(--orange)' }}>101–150% = 65 Marks (-5)</span>
          <span>·</span>
          <span style={{ color: 'var(--red)' }}>&gt;150% / Escalated = -10 Penalty</span>
          <span>·</span>
          <span style={{ color: 'var(--purple)' }}>Supervisor Reject = -15/Rework</span>
        </div>
        <div className="font-black tabular-nums" style={{ color: 'var(--blue)' }}>
          Plant Avg TAT Mark: {avgTatMark}/100
        </div>
      </div>

      {/* SHIFT TEAM LEADER & MF MANAGER ACCOUNTABILITY SCORECARD */}
      <section className="mis-panel overflow-hidden">
        <div className="mis-panel-header px-3 py-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserCheck className="w-4 h-4" style={{ color: 'var(--blue)' }} />
            <span className="text-[11px] font-extrabold uppercase">
              Minifactory Shift Team Leader & Manager Closure Scorecard (Click Row to Filter)
            </span>
          </div>
          {ownerFilter !== 'ALL' && (
            <button
              type="button"
              onClick={() => setOwnerFilter('ALL')}
              className="text-[10px] font-extrabold underline cursor-pointer"
              style={{ color: 'var(--blue)' }}
            >
              Clear Filter ({ownerFilter})
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="mis-table">
            <thead>
              <tr>
                <th>Shift Team Leader (Responsible)</th>
                <th>Minifactory Manager</th>
                <th className="text-right">Pending TL Closure</th>
                <th className="text-right">Shift Sup Verify</th>
                <th className="text-right">Escalated (Mgr)</th>
                <th className="text-right">Verified Closed</th>
                <th className="text-right">Avg Actual TAT</th>
                <th className="text-right">Avg TAT Mark</th>
              </tr>
            </thead>
            <tbody>
              {ownerSummary.map((row) => {
                const avgMins = row.tatCount ? Math.round(row.totalTatMins / row.tatCount) : 0;
                const avgMark = row.tatCount ? Math.round(row.totalTatMarks / row.tatCount) : 100;
                const isSelected = ownerFilter === row.owner;
                return (
                  <tr
                    key={row.owner}
                    onClick={() => setOwnerFilter(isSelected ? 'ALL' : row.owner)}
                    className="cursor-pointer"
                    style={{ backgroundColor: isSelected ? 'var(--blue-soft)' : undefined }}
                  >
                    <td className="font-extrabold">
                      {row.owner}
                      {row.owner === activePerson && (
                        <span className="ml-1.5 text-[9px] font-black uppercase px-1.5 py-0.5 rounded grad-primary">YOU</span>
                      )}
                    </td>
                    <td className="text-[10.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                      {row.mfManager}
                    </td>
                    <td className="text-right tabular-nums font-black" style={{ color: row.pendingClosure > 0 ? 'var(--orange)' : 'var(--green)' }}>
                      {row.pendingClosure}
                    </td>
                    <td className="text-right tabular-nums font-bold" style={{ color: 'var(--blue)' }}>
                      {row.awaitingVerify}
                    </td>
                    <td className="text-right tabular-nums font-black" style={{ color: row.escalated > 0 ? 'var(--red)' : 'var(--text-muted)' }}>
                      {row.escalated}
                    </td>
                    <td className="text-right tabular-nums font-bold" style={{ color: 'var(--green)' }}>
                      {row.verifiedClosed}
                    </td>
                    <td className="text-right tabular-nums font-bold">{formatDurationMinutes(avgMins)}</td>
                    <td className="text-right tabular-nums">
                      <StatusBadge
                        status={avgMark >= 90 ? 'GREEN' : avgMark >= 70 ? 'AMBER' : 'RED'}
                        label={`${avgMark} / 100`}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* MASTER TABULAR CLOSED-LOOP CAPA & TAT TRACKER */}
      <section className="mis-panel overflow-hidden">
        <div className="mis-panel-header px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5" style={{ color: 'var(--blue)' }} />
            <span className="text-[11px] font-extrabold uppercase">
              Master CAPA, Before/After Proof & Shift Verification Register ({filtered.length} Tickets)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'ALL', label: 'All' },
                { id: 'OPEN_PENDING_CLOSURE', label: 'With Shift TL' },
                { id: 'PENDING_VERIFICATION', label: 'Shift Sup Verify' },
                { id: 'ESCALATED_TO_MANAGER', label: 'Escalated' },
                { id: 'OVERDUE', label: 'Overdue' },
                { id: 'VERIFIED_CLOSED', label: 'Closed' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className="min-h-[30px] px-2 py-1 rounded text-[10px] font-extrabold cursor-pointer"
                style={{
                  backgroundColor: statusFilter === f.id ? 'var(--blue)' : 'var(--bg-input)',
                  color: statusFilter === f.id ? '#ffffff' : 'var(--text-main)',
                  border: `1px solid ${statusFilter === f.id ? 'var(--blue)' : 'var(--border)'}`,
                }}
              >
                {f.label}
              </button>
            ))}

            <select
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value as ZoneId | 'ALL')}
              className="h-[30px] px-2 text-[10.5px] font-bold mis-input"
              aria-label="Zone filter"
            >
              <option value="ALL">All Zones</option>
              <option value="MF1">MF1</option>
              <option value="MF2">MF2</option>
              <option value="MF3">MF3 (ETB)</option>
              <option value="MACH">Machining</option>
            </select>

            <select
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
              className="h-[30px] px-2 text-[10.5px] font-bold mis-input max-w-[180px]"
              aria-label="Responsible Owner filter"
            >
              <option value="ALL">All Team Leaders</option>
              {PLANT_PERSONNEL.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="mis-table">
            <thead>
              <tr>
                <th>Ticket</th>
                <th>Zone / Shift</th>
                <th>Type</th>
                <th>Issue & Category</th>
                <th>Governance Chain</th>
                <th className="text-center">Before / After Proof</th>
                <th className="text-right">Actual / Target TAT</th>
                <th className="text-center">TAT Mark</th>
                <th>Stage</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="text-center py-8" style={{ color: 'var(--text-muted)' }}>
                    No CAPA tickets match the selected filters.
                  </td>
                </tr>
              ) : (
                filtered.map((ticket) => {
                  const zone = ZONE_MAP[ticket.zoneId];
                  const beforePhoto = photos[ticket.beforePhotoId];
                  const afterPhoto = ticket.afterPhotoId ? photos[ticket.afterPhotoId] : undefined;
                  const tat = computeTicketTat(ticket);

                  return (
                    <tr
                      key={ticket.id}
                      style={{
                        backgroundColor:
                          ticket.status === 'ESCALATED_TO_MANAGER' || tat.isOverdue
                            ? 'rgba(220, 38, 38, 0.05)'
                            : undefined,
                      }}
                    >
                      <td className="font-black tabular-nums whitespace-nowrap" style={{ color: 'var(--blue)' }}>
                        {ticket.id}
                        <div className="text-[9px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                          {new Date(ticket.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </td>

                      <td className="whitespace-nowrap">
                        <div className="font-extrabold">{ticket.subLineCode}</div>
                        <div className="text-[9.5px]" style={{ color: 'var(--text-muted)' }}>
                          {zone.shortName} · Sh {ticket.shift}
                        </div>
                      </td>

                      <td className="whitespace-nowrap">
                        <StatusBadge status={ticket.auditType} />
                      </td>

                      <td className="max-w-[250px]">
                        <div className="text-[10px] font-extrabold" style={{ color: 'var(--navy)' }}>
                          {ticket.categoryLabel}
                        </div>
                        <div className="text-[11px] leading-snug">{ticket.description}</div>
                        {ticket.closureNotes && (
                          <div className="mt-0.5 text-[10px] font-semibold" style={{ color: 'var(--green)' }}>
                            Fix: {ticket.closureNotes}
                          </div>
                        )}
                        {ticket.escalationReason && (
                          <div className="mt-0.5 text-[10px] font-bold" style={{ color: 'var(--red)' }}>
                            Escalated: {ticket.escalationReason}
                          </div>
                        )}
                      </td>

                      <td className="whitespace-nowrap text-[10px]">
                        <div style={{ color: 'var(--text-muted)' }}>
                          <strong>{ticket.auditType === 'PLANNED' ? 'Aud:' : 'Init:'}</strong>{' '}
                          {ticket.initiatorName.split(' (')[0]}
                        </div>
                        <div className="font-extrabold">
                          <strong>TL:</strong> {ticket.assignedOwner.split(' (')[0]}
                        </div>
                        <div style={{ color: 'var(--blue)' }}>
                          <strong>Sup:</strong> {ticket.verifierName.split(' (')[0]}
                        </div>
                        <div style={{ color: ticket.status === 'ESCALATED_TO_MANAGER' ? 'var(--red)' : 'var(--text-muted)' }}>
                          <strong>Mgr:</strong> {ticket.mfManagerName.split(' (')[0]}
                        </div>
                      </td>

                      <td>
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              beforePhoto &&
                              onInspectPhoto(
                                beforePhoto.dataUrl,
                                `${ticket.id} · BEFORE (${ticket.initiatorName})`,
                                `${zone.name} · ${beforePhoto.displayTimestamp}`
                              )
                            }
                            className="w-16 h-12 rounded border overflow-hidden bg-black relative cursor-pointer shrink-0"
                            style={{ borderColor: 'var(--orange)' }}
                            title="Inspect Before Photo"
                          >
                            {beforePhoto && (
                              <img src={beforePhoto.dataUrl} alt="Before" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                            )}
                            <span className="absolute bottom-0 inset-x-0 bg-black/75 text-[8px] font-extrabold text-amber-300 text-center">
                              BEFORE
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              afterPhoto
                                ? onInspectPhoto(
                                    afterPhoto.dataUrl,
                                    `${ticket.id} · AFTER (${ticket.closedBy || ticket.assignedOwner})`,
                                    `${zone.name} · ${afterPhoto.displayTimestamp}`
                                  )
                                : onOpenCapaClosure(ticket)
                            }
                            className="w-16 h-12 rounded border overflow-hidden bg-black relative flex items-center justify-center cursor-pointer shrink-0"
                            style={{ borderColor: afterPhoto ? 'var(--green)' : 'var(--border)' }}
                            title={afterPhoto ? 'Inspect After Photo' : 'Upload After Photo'}
                          >
                            {afterPhoto ? (
                              <>
                                <img src={afterPhoto.dataUrl} alt="After" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                                <span className="absolute bottom-0 inset-x-0 bg-black/75 text-[8px] font-extrabold text-emerald-300 text-center">
                                  AFTER
                                </span>
                              </>
                            ) : (
                              <span className="text-[8px] font-bold text-slate-300 text-center px-1 leading-tight">
                                + AFTER
                              </span>
                            )}
                          </button>
                        </div>
                      </td>

                      <td className="text-right tabular-nums whitespace-nowrap">
                        <div
                          className="font-black text-[11.5px] inline-flex items-center gap-1"
                          style={{ color: tat.isOverdue || tat.ratio > 1 ? 'var(--red)' : 'var(--green)' }}
                        >
                          <Clock className="w-3 h-3" />
                          {tat.formattedActual}
                        </div>
                        <div className="text-[9.5px]" style={{ color: 'var(--text-muted)' }}>
                          SLA: {tat.formattedTarget}
                        </div>
                      </td>

                      <td className="text-center whitespace-nowrap">
                        <div className="font-black tabular-nums text-[12px]">{tat.tatMark}</div>
                        <StatusBadge status={tat.band} />
                      </td>

                      <td className="whitespace-nowrap">
                        <StatusBadge status={ticket.status} />
                        {ticket.reworkCount > 0 && (
                          <div className="text-[9px] font-bold mt-0.5" style={{ color: 'var(--red)' }}>
                            Rework ×{ticket.reworkCount}
                          </div>
                        )}
                      </td>

                      <td className="text-right whitespace-nowrap">
                        {ticket.status === 'OPEN_PENDING_CLOSURE' ? (
                          <div className="inline-flex flex-col items-end gap-1">
                            <button
                              type="button"
                              onClick={() => onOpenCapaClosure(ticket)}
                              className="min-h-[30px] px-2.5 py-1 rounded text-[10px] font-extrabold grad-green inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Camera className="w-3 h-3" /> TL After Photo
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEscalateModal(ticket)}
                              className="min-h-[26px] px-2 py-0.5 rounded text-[9.5px] font-extrabold border inline-flex items-center gap-1 cursor-pointer"
                              style={{
                                backgroundColor: 'rgba(220, 38, 38, 0.08)',
                                borderColor: 'var(--red)',
                                color: 'var(--red)',
                              }}
                              title="Not closed in shift? Escalate to Minifactory Manager & 5S Coordinator"
                            >
                              <ArrowUpRight className="w-3 h-3" /> Escalate to MF Mgr
                            </button>
                          </div>
                        ) : ticket.status === 'PENDING_VERIFICATION' ? (
                          <div className="flex flex-col items-end gap-1">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => onVerifyCapa(ticket.id, 'APPROVED', activePerson)}
                                className="min-h-[28px] px-2 py-0.5 rounded text-[9.5px] font-extrabold grad-primary inline-flex items-center gap-1 cursor-pointer"
                                title="Shift Supervisor Verify & Close"
                              >
                                <ThumbsUp className="w-3 h-3" /> Sup Verify
                              </button>
                              <button
                                type="button"
                                onClick={() => onVerifyCapa(ticket.id, 'REJECTED', activePerson)}
                                className="min-h-[28px] px-2 py-0.5 rounded text-[9.5px] font-extrabold border inline-flex items-center gap-1 cursor-pointer"
                                style={{
                                  backgroundColor: 'rgba(220, 38, 38, 0.1)',
                                  borderColor: 'var(--red)',
                                  color: 'var(--red)',
                                }}
                                title="Reject & Reopen (-15 Rework Penalty)"
                              >
                                <ThumbsDown className="w-3 h-3" /> Reject
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleOpenEscalateModal(ticket)}
                              className="text-[9px] font-extrabold underline cursor-pointer"
                              style={{ color: 'var(--red)' }}
                            >
                              Escalate to MF Manager →
                            </button>
                          </div>
                        ) : ticket.status === 'ESCALATED_TO_MANAGER' ? (
                          <div className="inline-flex flex-col items-end gap-1">
                            {!afterPhoto ? (
                              <button
                                type="button"
                                onClick={() => onOpenCapaClosure(ticket)}
                                className="min-h-[30px] px-2.5 py-1 rounded text-[10px] font-extrabold grad-green inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Camera className="w-3 h-3" /> MF Mgr Close
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onVerifyCapa(ticket.id, 'APPROVED', activePerson)}
                                className="min-h-[30px] px-2.5 py-1 rounded text-[10px] font-extrabold grad-primary inline-flex items-center gap-1 cursor-pointer"
                              >
                                <ThumbsUp className="w-3 h-3" /> 5S Coord Close
                              </button>
                            )}
                            <span className="text-[9px] font-bold" style={{ color: 'var(--red)' }}>
                              Mgr: {ticket.mfManagerName.split(' (')[0]}
                            </span>
                          </div>
                        ) : (
                          <div className="inline-flex flex-col items-end">
                            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold" style={{ color: 'var(--green)' }}>
                              <CheckCircle2 className="w-3.5 h-3.5" /> Closed
                            </span>
                            <span className="text-[9px]" style={{ color: 'var(--text-muted)' }}>
                              by {(ticket.verifiedBy || ticket.verifierName).split(' (')[0]}
                            </span>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* SHIFT SUPERVISOR ESCALATION MODAL */}
      {escalatingTicket && (
        <div
          className="fixed inset-0 z-50 mis-modal-backdrop flex items-center justify-center p-3"
          onClick={() => setEscalatingTicket(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Escalate Finding to Minifactory Manager and 5S Coordinator"
        >
          <form
            onSubmit={handleSubmitEscalation}
            onClick={(e) => e.stopPropagation()}
            className="mis-modal w-full max-w-lg overflow-hidden"
          >
            <div className="mis-panel-header px-4 py-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" style={{ color: 'var(--red)' }} />
                <span className="text-[12px] font-extrabold uppercase" style={{ color: 'var(--red)' }}>
                  Escalate {escalatingTicket.id} to Minifactory Manager & 5S Coordinator
                </span>
              </div>
              <button
                type="button"
                onClick={() => setEscalatingTicket(null)}
                className="p-1 rounded border cursor-pointer"
                style={{ borderColor: 'var(--border)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 text-[11px]">
              <div className="p-2.5 rounded border space-y-1" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
                <div><strong>Zone / Line:</strong> {escalatingTicket.subLineCode} (Shift {escalatingTicket.shift})</div>
                <div><strong>Shift Team Leader:</strong> {escalatingTicket.assignedOwner}</div>
                <div><strong>Escalating Supervisor:</strong> {activePerson}</div>
                <div className="font-bold" style={{ color: 'var(--red)' }}>
                  <strong>Escalation Target:</strong> {escalatingTicket.mfManagerName} + {escalatingTicket.coordinatorName}
                </div>
              </div>

              <div>
                <label className="block text-[9.5px] font-extrabold uppercase mb-1" style={{ color: 'var(--text-muted)' }}>
                  Escalation Reason (Mandatory)
                </label>
                <textarea
                  rows={3}
                  value={escalationReason}
                  onChange={(e) => setEscalationReason(e.target.value)}
                  className="w-full p-2 text-[11px] mis-input"
                  required
                />
              </div>
            </div>

            <div className="px-4 py-2.5 border-t flex items-center justify-end gap-2" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
              <button
                type="button"
                onClick={() => setEscalatingTicket(null)}
                className="min-h-[36px] px-3 py-1 rounded text-[11px] font-bold border cursor-pointer"
                style={{ borderColor: 'var(--border)' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[36px] px-4 py-1 rounded text-[11px] font-extrabold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--red)' }}
              >
                Confirm Escalation to MF Manager & 5S Coord
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
