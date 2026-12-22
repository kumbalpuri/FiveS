import React, { useMemo, useState } from 'react';
import { Award, ChevronLeft, ChevronRight, Clock, Gauge, Medal, Trophy, Users } from 'lucide-react';
import {
  AuditRecord,
  CapaTicket,
  PlannedAuditSchedule,
  ShiftCode,
  ZoneId,
} from '../types/audit';
import {
  computeTicketTat,
  formatDurationMinutes,
  getShiftSupervisor,
  getShiftTeamLeader,
  PRODUCTION_ZONES,
} from '../data/zones';
import { StatusBadge } from './StatusBadge';

interface LeaderboardViewProps {
  audits: AuditRecord[];
  capas: CapaTicket[];
  schedules: PlannedAuditSchedule[];
  selectedDate: string;
  activePerson: string;
  onStartAuditForZone: (zoneId: ZoneId) => void;
}

type SortCriterion = 'COMBINED' | 'FIVE_S' | 'CAPA_SPEED';

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  audits,
  capas,
  schedules,
  selectedDate,
  activePerson,
  onStartAuditForZone,
}) => {
  const [monthOffset, setMonthOffset] = useState(0);
  const [sortBy, setSortBy] = useState<SortCriterion>('COMBINED');
  const [zoneFilter, setZoneFilter] = useState<ZoneId | 'ALL'>('ALL');
  const [shiftFilter, setShiftFilter] = useState<ShiftCode | 'ALL'>('ALL');

  const { monthKey, monthLabel } = useMemo(() => {
    const [yStr, mStr] = selectedDate.split('-');
    const base = new Date(Number(yStr) || 2026, (Number(mStr) || 12) - 1 + monthOffset, 1);
    const yyyy = base.getFullYear();
    const mm = String(base.getMonth() + 1).padStart(2, '0');
    return {
      monthKey: `${yyyy}-${mm}`,
      monthLabel: `${mm} / ${yyyy}`,
    };
  }, [selectedDate, monthOffset]);

  const monthAudits = useMemo(
    () => audits.filter((a) => a.date.startsWith(monthKey)),
    [audits, monthKey]
  );

  const monthCapas = useMemo(
    () => capas.filter((c) => c.date.startsWith(monthKey)),
    [capas, monthKey]
  );

  // Helper to compute CAPA closure speed metrics for any slice of CAPA tickets
  const computeCapaSpeedStats = (tickets: CapaTicket[]) => {
    if (tickets.length === 0) {
      return {
        total: 0,
        closed: 0,
        open: 0,
        escalated: 0,
        avgActualMins: null as number | null,
        fastestMins: null as number | null,
        onTimePct: 100,
        avgTatMark: 100,
      };
    }

    const stats = tickets.map((t) => ({ ticket: t, tat: computeTicketTat(t) }));
    const closedTickets = stats.filter((s) => Boolean(s.ticket.afterSubmittedAt));
    const speedPool = closedTickets.length > 0 ? closedTickets : stats;

    const avgActualMins = Math.round(
      speedPool.reduce((acc, s) => acc + s.tat.actualMinutes, 0) / speedPool.length
    );
    const fastestMins = Math.min(...speedPool.map((s) => s.tat.actualMinutes));
    const onTimeCount = speedPool.filter((s) => s.tat.ratio <= 1.0 && !s.ticket.escalatedAt).length;
    const onTimePct = Math.round((onTimeCount / speedPool.length) * 100);
    const avgTatMark = Math.round(
      stats.reduce((acc, s) => acc + s.tat.tatMark, 0) / stats.length
    );

    return {
      total: tickets.length,
      closed: tickets.filter((t) => t.status === 'VERIFIED_CLOSED' || Boolean(t.afterSubmittedAt)).length,
      open: tickets.filter((t) => t.status === 'OPEN_PENDING_CLOSURE' || t.status === 'PENDING_VERIFICATION').length,
      escalated: tickets.filter((t) => t.status === 'ESCALATED_TO_MANAGER').length,
      avgActualMins,
      fastestMins,
      onTimePct,
      avgTatMark,
    };
  };

  // 1. MINIFACTORY MONTHLY LEADERBOARD
  const mfLeaderboard = useMemo(() => {
    const rows = PRODUCTION_ZONES.map((zone) => {
      const zAudits = monthAudits.filter((a) => a.zoneId === zone.id);
      const zCapas = monthCapas.filter((c) => c.zoneId === zone.id);
      const zSchedules = schedules.filter((s) => s.zoneId === zone.id);

      const plannedMtd = zSchedules.reduce((s, x) => s + x.plannedCountThisMonth, 0);
      const completedMtd = zSchedules.reduce((s, x) => s + x.completedCountThisMonth, 0);
      const adherencePct = plannedMtd > 0 ? Math.round((completedMtd / plannedMtd) * 100) : 100;

      const avg5sPct = zAudits.length
        ? Number((zAudits.reduce((s, a) => s + a.effectiveScorePct, 0) / zAudits.length).toFixed(2))
        : 0;

      const capaStats = computeCapaSpeedStats(zCapas);
      const compositeScore = zAudits.length
        ? Number((avg5sPct * 0.7 + capaStats.avgTatMark * 0.3).toFixed(2))
        : 0;

      return {
        zone,
        auditCount: zAudits.length,
        plannedAudits: zAudits.filter((a) => a.auditType === 'PLANNED').length,
        randomAudits: zAudits.filter((a) => a.auditType === 'RANDOM').length,
        avg5sPct,
        adherencePct,
        capaStats,
        compositeScore,
      };
    });

    return rows.sort((a, b) => {
      if (sortBy === 'FIVE_S') return b.avg5sPct - a.avg5sPct;
      if (sortBy === 'CAPA_SPEED') {
        const aMins = a.capaStats.avgActualMins ?? 99999;
        const bMins = b.capaStats.avgActualMins ?? 99999;
        return aMins - bMins || b.capaStats.avgTatMark - a.capaStats.avgTatMark;
      }
      return b.compositeScore - a.compositeScore;
    });
  }, [monthAudits, monthCapas, schedules, sortBy]);

  // 2. SHIFT TEAM MONTHLY LEADERBOARD (4 Minifactories × 3 Shifts = 12 Teams)
  const shiftTeamLeaderboard = useMemo(() => {
    const shifts: ShiftCode[] = ['A', 'B', 'C'];
    const allTeams = PRODUCTION_ZONES.flatMap((zone) =>
      shifts.map((shift) => {
        const teamAudits = monthAudits.filter((a) => a.zoneId === zone.id && a.shift === shift);
        const teamCapas = monthCapas.filter((c) => c.zoneId === zone.id && c.shift === shift);
        const avg5sPct = teamAudits.length
          ? Number((teamAudits.reduce((s, a) => s + a.effectiveScorePct, 0) / teamAudits.length).toFixed(2))
          : 0;
        const capaStats = computeCapaSpeedStats(teamCapas);
        const compositeScore = teamAudits.length
          ? Number((avg5sPct * 0.7 + capaStats.avgTatMark * 0.3).toFixed(2))
          : 0;

        return {
          key: `${zone.id}-${shift}`,
          zone,
          shift,
          teamLeader: getShiftTeamLeader(zone.id, shift),
          shiftSupervisor: getShiftSupervisor(shift),
          auditCount: teamAudits.length,
          avg5sPct,
          capaStats,
          compositeScore,
        };
      })
    );

    return allTeams
      .filter((t) => (zoneFilter === 'ALL' ? true : t.zone.id === zoneFilter))
      .filter((t) => (shiftFilter === 'ALL' ? true : t.shift === shiftFilter))
      .sort((a, b) => {
        if (sortBy === 'FIVE_S') return b.avg5sPct - a.avg5sPct;
        if (sortBy === 'CAPA_SPEED') {
          const aHasCapa = a.capaStats.total > 0;
          const bHasCapa = b.capaStats.total > 0;
          if (aHasCapa !== bHasCapa) return aHasCapa ? -1 : 1;
          const aMins = a.capaStats.avgActualMins ?? 99999;
          const bMins = b.capaStats.avgActualMins ?? 99999;
          return aMins - bMins || b.capaStats.avgTatMark - a.capaStats.avgTatMark;
        }
        return b.compositeScore - a.compositeScore;
      });
  }, [monthAudits, monthCapas, zoneFilter, shiftFilter, sortBy]);

  // 3. PLANT-WIDE SHIFT COMPARISON (Shift A vs B vs C)
  const shiftRollup = useMemo(() => {
    return (['A', 'B', 'C'] as ShiftCode[]).map((shift) => {
      const sAudits = monthAudits.filter((a) => a.shift === shift);
      const sCapas = monthCapas.filter((c) => c.shift === shift);
      const avg5sPct = sAudits.length
        ? Number((sAudits.reduce((s, a) => s + a.effectiveScorePct, 0) / sAudits.length).toFixed(1))
        : 0;
      const capaStats = computeCapaSpeedStats(sCapas);
      return {
        shift,
        supervisor: getShiftSupervisor(shift),
        auditCount: sAudits.length,
        avg5sPct,
        capaStats,
      };
    });
  }, [monthAudits, monthCapas]);

  const topMf = useMemo(
    () => [...mfLeaderboard].sort((a, b) => b.compositeScore - a.compositeScore)[0],
    [mfLeaderboard]
  );

  const fastestTeam = useMemo(() => {
    const withCapas = shiftTeamLeaderboard.filter((t) => t.capaStats.avgActualMins !== null);
    if (!withCapas.length) return shiftTeamLeaderboard[0];
    return [...withCapas].sort(
      (a, b) => (a.capaStats.avgActualMins ?? 9999) - (b.capaStats.avgActualMins ?? 9999)
    )[0];
  }, [shiftTeamLeaderboard]);

  const highest5sTeam = useMemo(
    () => [...shiftTeamLeaderboard].sort((a, b) => b.avg5sPct - a.avg5sPct)[0],
    [shiftTeamLeaderboard]
  );

  const renderRankBadge = (rank: number) => {
    if (rank === 1) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded font-black text-[10.5px] bg-amber-400/25 text-amber-800 border border-amber-500/50">
          <Trophy className="w-3 h-3 text-amber-600" /> #1
        </span>
      );
    }
    if (rank === 2) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded font-black text-[10.5px] bg-slate-300/40 text-slate-700 border border-slate-400/60">
          <Medal className="w-3 h-3 text-slate-600" /> #2
        </span>
      );
    }
    if (rank === 3) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded font-black text-[10.5px] bg-orange-300/30 text-orange-800 border border-orange-400/60">
          <Award className="w-3 h-3 text-orange-600" /> #3
        </span>
      );
    }
    return (
      <span className="font-extrabold tabular-nums text-[11px]" style={{ color: 'var(--text-muted)' }}>
        #{rank}
      </span>
    );
  };

  return (
    <div className="space-y-3 pb-16 sm:pb-4">
      {/* TOP LEADERBOARD HEADER & SORT / FILTER CONTROLS */}
      <section className="mis-panel px-3 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 shrink-0" style={{ color: '#d97706' }} />
          <div>
            <div className="text-[12px] font-extrabold uppercase">
              Monthly 5S & CAPA Speed Leaderboard
            </div>
            <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
              Ranking all Minifactories & Shift Teams by Monthly Average 5S Audit Score & CAPA Closure TAT Speed
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Month Switcher */}
          <div
            className="inline-flex items-center rounded border overflow-hidden h-[32px]"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-input)' }}
          >
            <button
              type="button"
              onClick={() => setMonthOffset((m) => m - 1)}
              className="px-2 h-full hover:bg-slate-200/60 cursor-pointer"
              aria-label="Previous Month"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-2.5 text-[11px] font-black tabular-nums">{monthLabel}</span>
            <button
              type="button"
              onClick={() => setMonthOffset((m) => m + 1)}
              className="px-2 h-full hover:bg-slate-200/60 cursor-pointer"
              aria-label="Next Month"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Sort Criterion */}
          <div className="inline-flex rounded border overflow-hidden" style={{ borderColor: 'var(--border)' }}>
            {(
              [
                { id: 'COMBINED', label: 'Combined Rank' },
                { id: 'FIVE_S', label: 'Monthly 5S %' },
                { id: 'CAPA_SPEED', label: 'CAPA Speed (TAT)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSortBy(opt.id)}
                className="min-h-[32px] px-2.5 py-1 text-[10px] font-extrabold cursor-pointer"
                style={{
                  backgroundColor: sortBy === opt.id ? 'var(--topbar-bg)' : 'var(--bg-input)',
                  color: sortBy === opt.id ? '#ffffff' : 'var(--text-main)',
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* CHAMPION PODIUM & SHIFT A/B/C COMPARISON CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2.5">
        {topMf && (
          <div className="mis-panel p-2.5" style={{ borderTop: '3px solid #d97706' }}>
            <div className="text-[9.5px] font-extrabold uppercase flex items-center justify-between" style={{ color: '#b45309' }}>
              <span>#1 Leading Minifactory</span>
              <Trophy className="w-3.5 h-3.5" />
            </div>
            <div className="text-[13.5px] font-black mt-0.5 truncate">{topMf.zone.name}</div>
            <div className="text-[10px] font-semibold truncate" style={{ color: 'var(--text-muted)' }}>
              Mgr: {topMf.zone.mfManager}
            </div>
            <div className="mt-1.5 flex items-baseline justify-between text-[11px] font-extrabold tabular-nums">
              <span style={{ color: 'var(--green)' }}>5S Avg: {topMf.avg5sPct.toFixed(1)}%</span>
              <span style={{ color: 'var(--blue)' }}>
                TAT: {topMf.capaStats.avgActualMins !== null ? formatDurationMinutes(topMf.capaStats.avgActualMins) : '--'}
              </span>
            </div>
          </div>
        )}

        {fastestTeam && (
          <div className="mis-panel p-2.5" style={{ borderTop: '3px solid var(--green)' }}>
            <div className="text-[9.5px] font-extrabold uppercase flex items-center justify-between" style={{ color: 'var(--green)' }}>
              <span>Fastest CAPA Closure Team</span>
              <Gauge className="w-3.5 h-3.5" />
            </div>
            <div className="text-[13.5px] font-black mt-0.5 truncate">
              {fastestTeam.zone.shortName} · Shift {fastestTeam.shift}
            </div>
            <div className="text-[10px] font-semibold truncate" style={{ color: 'var(--text-muted)' }}>
              TL: {fastestTeam.teamLeader.split(' (')[0]}
            </div>
            <div className="mt-1.5 flex items-baseline justify-between text-[11px] font-extrabold tabular-nums">
              <span style={{ color: 'var(--green)' }}>
                Avg TAT:{' '}
                {fastestTeam.capaStats.avgActualMins !== null
                  ? formatDurationMinutes(fastestTeam.capaStats.avgActualMins)
                  : '--'}
              </span>
              <span style={{ color: 'var(--cyan)' }}>On-Time: {fastestTeam.capaStats.onTimePct}%</span>
            </div>
          </div>
        )}

        {highest5sTeam && (
          <div className="mis-panel p-2.5" style={{ borderTop: '3px solid var(--blue)' }}>
            <div className="text-[9.5px] font-extrabold uppercase flex items-center justify-between" style={{ color: 'var(--blue)' }}>
              <span>Top Monthly 5S Shift Team</span>
              <Award className="w-3.5 h-3.5" />
            </div>
            <div className="text-[13.5px] font-black mt-0.5 truncate">
              {highest5sTeam.zone.shortName} · Shift {highest5sTeam.shift}
            </div>
            <div className="text-[10px] font-semibold truncate" style={{ color: 'var(--text-muted)' }}>
              TL: {highest5sTeam.teamLeader.split(' (')[0]}
            </div>
            <div className="mt-1.5 flex items-baseline justify-between text-[11px] font-extrabold tabular-nums">
              <span style={{ color: 'var(--green)' }}>5S Avg: {highest5sTeam.avg5sPct.toFixed(1)}%</span>
              <span style={{ color: 'var(--text-muted)' }}>{highest5sTeam.auditCount} Audits</span>
            </div>
          </div>
        )}

        {/* Shift A / B / C Overall Comparison */}
        <div className="mis-panel p-2.5" style={{ borderTop: '3px solid var(--purple)' }}>
          <div className="text-[9.5px] font-extrabold uppercase flex items-center justify-between mb-1" style={{ color: 'var(--purple)' }}>
            <span>Plant Shift Comparison</span>
            <Users className="w-3.5 h-3.5" />
          </div>
          <div className="space-y-1">
            {shiftRollup.map((sr) => (
              <div key={sr.shift} className="flex items-center justify-between text-[10.5px] tabular-nums">
                <span className="font-extrabold">Shift {sr.shift}</span>
                <span className="font-bold" style={{ color: sr.avg5sPct >= 90 ? 'var(--green)' : 'var(--amber)' }}>
                  5S {sr.avg5sPct}%
                </span>
                <span className="font-bold" style={{ color: 'var(--blue)' }}>
                  TAT {sr.capaStats.avgActualMins !== null ? formatDurationMinutes(sr.capaStats.avgActualMins) : '--'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* TABLE 1: MINIFACTORY MONTHLY LEADERBOARD */}
      <section className="mis-panel overflow-hidden">
        <div className="mis-panel-header px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11.5px] font-extrabold uppercase">
            1. Minifactory Monthly Leaderboard ({monthLabel}) — Ranked by{' '}
            {sortBy === 'COMBINED'
              ? 'Composite Score (70% 5S + 30% CAPA Speed)'
              : sortBy === 'FIVE_S'
                ? 'Monthly Avg 5S Score'
                : 'Fastest CAPA Closure Speed'}
          </span>
          <span className="text-[10px] font-semibold" style={{ color: 'var(--text-muted)' }}>
            4 Production Minifactories · {monthAudits.length} Audits · {monthCapas.length} CAPAs
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="mis-table">
            <thead>
              <tr>
                <th className="w-16 text-center">Rank</th>
                <th>Minifactory</th>
                <th>Minifactory Manager</th>
                <th className="text-center">Monthly Audits</th>
                <th className="w-40">Monthly Avg 5S %</th>
                <th className="text-right">Plan Adherence</th>
                <th className="text-right">CAPA Closure Speed</th>
                <th className="text-right">On-Time SLA</th>
                <th className="text-center">TAT Mark</th>
                <th className="text-center">Open / Esc</th>
                <th className="text-right">Composite Score</th>
              </tr>
            </thead>
            <tbody>
              {mfLeaderboard.map((row, idx) => {
                const rank = idx + 1;
                const scoreColor =
                  row.avg5sPct >= 90 ? 'var(--green)' : row.avg5sPct >= 80 ? 'var(--amber)' : 'var(--red)';
                return (
                  <tr
                    key={row.zone.id}
                    onClick={() => onStartAuditForZone(row.zone.id)}
                    className="cursor-pointer"
                    title="Click to audit this Minifactory"
                  >
                    <td className="text-center">{renderRankBadge(rank)}</td>
                    <td className="font-extrabold whitespace-nowrap">
                      {row.zone.name}
                      {row.zone.isEsdZone && (
                        <span
                          className="ml-1.5 px-1.5 py-0.5 rounded text-[8.5px] font-black text-white"
                          style={{ backgroundColor: 'var(--topbar-bg)' }}
                        >
                          ESD
                        </span>
                      )}
                    </td>
                    <td className="text-[10.5px] font-bold whitespace-nowrap">{row.zone.mfManager}</td>
                    <td className="text-center tabular-nums font-bold">
                      {row.auditCount}{' '}
                      <span className="text-[9.5px]" style={{ color: 'var(--text-muted)' }}>
                        ({row.plannedAudits}P / {row.randomAudits}R)
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 rounded-full overflow-hidden bg-slate-200">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(100, row.avg5sPct)}%`,
                              backgroundColor: scoreColor,
                            }}
                          />
                        </div>
                        <span className="font-black tabular-nums text-[11px] w-12 text-right" style={{ color: scoreColor }}>
                          {row.avg5sPct.toFixed(1)}%
                        </span>
                      </div>
                    </td>
                    <td className="text-right tabular-nums font-bold">{row.adherencePct}%</td>
                    <td className="text-right tabular-nums whitespace-nowrap font-black" style={{ color: 'var(--blue)' }}>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {row.capaStats.avgActualMins !== null
                          ? formatDurationMinutes(row.capaStats.avgActualMins)
                          : '--'}
                      </span>
                      <div className="text-[9px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                        {row.capaStats.closed}/{row.capaStats.total} Closed
                      </div>
                    </td>
                    <td className="text-right tabular-nums font-extrabold" style={{ color: row.capaStats.onTimePct >= 85 ? 'var(--green)' : 'var(--orange)' }}>
                      {row.capaStats.onTimePct}%
                    </td>
                    <td className="text-center">
                      <StatusBadge
                        status={
                          row.capaStats.avgTatMark >= 90
                            ? 'GREEN'
                            : row.capaStats.avgTatMark >= 75
                              ? 'AMBER'
                              : 'RED'
                        }
                        label={`${row.capaStats.avgTatMark}/100`}
                      />
                    </td>
                    <td className="text-center tabular-nums whitespace-nowrap font-bold">
                      <span style={{ color: row.capaStats.open > 0 ? 'var(--orange)' : 'var(--green)' }}>
                        {row.capaStats.open}
                      </span>
                      {' / '}
                      <span style={{ color: row.capaStats.escalated > 0 ? 'var(--red)' : 'var(--text-muted)' }}>
                        {row.capaStats.escalated}
                      </span>
                    </td>
                    <td className="text-right tabular-nums font-black text-[12.5px]" style={{ color: 'var(--topbar-bg)' }}>
                      {row.compositeScore.toFixed(2)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* TABLE 2: SHIFT TEAM MONTHLY LEADERBOARD */}
      <section className="mis-panel overflow-hidden">
        <div className="mis-panel-header px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11.5px] font-extrabold uppercase">
            2. Shift Team Monthly Leaderboard ({shiftTeamLeaderboard.length} Minifactory Shift Teams)
          </span>

          <div className="flex flex-wrap items-center gap-1.5">
            <select
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value as ZoneId | 'ALL')}
              className="h-[28px] px-2 text-[10.5px] font-bold mis-input"
              aria-label="Filter Shift Teams by Minifactory"
            >
              <option value="ALL">All Minifactories</option>
              {PRODUCTION_ZONES.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.shortName}
                </option>
              ))}
            </select>

            <select
              value={shiftFilter}
              onChange={(e) => setShiftFilter(e.target.value as ShiftCode | 'ALL')}
              className="h-[28px] px-2 text-[10.5px] font-bold mis-input"
              aria-label="Filter Shift Teams by Shift"
            >
              <option value="ALL">All Shifts (A/B/C)</option>
              <option value="A">Shift A</option>
              <option value="B">Shift B</option>
              <option value="C">Shift C</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="mis-table">
            <thead>
              <tr>
                <th className="w-16 text-center">Rank</th>
                <th>Shift Team</th>
                <th>MF Shift Team Leader</th>
                <th>Shift Sup Verifier</th>
                <th className="text-right">Audits</th>
                <th className="w-36">Monthly Avg 5S %</th>
                <th className="text-center">CAPA Closed / Total</th>
                <th className="text-right">Avg Closure Speed</th>
                <th className="text-right">Fastest Fix</th>
                <th className="text-center">TAT Speed Mark</th>
                <th className="text-right">Composite Score</th>
              </tr>
            </thead>
            <tbody>
              {shiftTeamLeaderboard.map((team, idx) => {
                const rank = idx + 1;
                const isMine =
                  team.teamLeader === activePerson || team.shiftSupervisor === activePerson;
                const scoreColor =
                  team.avg5sPct >= 90 ? 'var(--green)' : team.avg5sPct >= 80 ? 'var(--amber)' : 'var(--red)';
                return (
                  <tr
                    key={team.key}
                    style={{ backgroundColor: isMine ? 'var(--blue-soft)' : undefined }}
                  >
                    <td className="text-center">{renderRankBadge(rank)}</td>
                    <td className="font-extrabold whitespace-nowrap">
                      <span>{team.zone.shortName}</span>
                      <span
                        className="ml-1.5 px-1.5 py-0.5 rounded text-[9px] font-black"
                        style={{
                          backgroundColor: 'rgba(54, 85, 143, 0.14)',
                          color: 'var(--topbar-bg)',
                        }}
                      >
                        Shift {team.shift}
                      </span>
                      {isMine && (
                        <span className="ml-1 px-1.5 py-0.5 rounded text-[8.5px] font-black grad-primary">
                          YOU
                        </span>
                      )}
                    </td>
                    <td className="font-bold whitespace-nowrap">{team.teamLeader}</td>
                    <td className="text-[10.5px] whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
                      {team.shiftSupervisor.split(' (')[0]}
                    </td>
                    <td className="text-right tabular-nums font-bold">{team.auditCount}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 rounded-full overflow-hidden bg-slate-200">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(100, team.avg5sPct)}%`,
                              backgroundColor: scoreColor,
                            }}
                          />
                        </div>
                        <span className="font-black tabular-nums text-[11px] w-11 text-right" style={{ color: scoreColor }}>
                          {team.auditCount > 0 ? `${team.avg5sPct.toFixed(1)}%` : '--'}
                        </span>
                      </div>
                    </td>
                    <td className="text-center tabular-nums font-bold">
                      {team.capaStats.closed} / {team.capaStats.total}
                    </td>
                    <td className="text-right tabular-nums font-black" style={{ color: 'var(--blue)' }}>
                      {team.capaStats.avgActualMins !== null
                        ? formatDurationMinutes(team.capaStats.avgActualMins)
                        : 'No CAPA'}
                    </td>
                    <td className="text-right tabular-nums font-bold" style={{ color: 'var(--green)' }}>
                      {team.capaStats.fastestMins !== null
                        ? formatDurationMinutes(team.capaStats.fastestMins)
                        : '--'}
                    </td>
                    <td className="text-center">
                      <StatusBadge
                        status={
                          team.capaStats.avgTatMark >= 90
                            ? 'GREEN'
                            : team.capaStats.avgTatMark >= 75
                              ? 'AMBER'
                              : 'RED'
                        }
                        label={`${team.capaStats.avgTatMark}/100`}
                      />
                    </td>
                    <td className="text-right tabular-nums font-black text-[12px]" style={{ color: 'var(--topbar-bg)' }}>
                      {team.auditCount > 0 ? team.compositeScore.toFixed(2) : '--'}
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
