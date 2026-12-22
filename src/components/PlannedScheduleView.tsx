import React, { useMemo, useState } from 'react';
import { CalendarClock, CheckCircle2, ClipboardCheck, Plus, UserCheck } from 'lucide-react';
import { AuditFrequency, PlannedAuditSchedule, ShiftCode, ZoneId } from '../types/audit';
import { getTodayDateStr, PLANT_PERSONNEL, PRODUCTION_ZONES, ZONE_MAP } from '../data/zones';
import { StatusBadge } from './StatusBadge';

interface PlannedScheduleViewProps {
  schedules: PlannedAuditSchedule[];
  activePerson: string;
  onStartPlannedAudit: (schedule: PlannedAuditSchedule) => void;
  onAddSchedule: (schedule: PlannedAuditSchedule) => void;
}

export const PlannedScheduleView: React.FC<PlannedScheduleViewProps> = ({
  schedules,
  activePerson,
  onStartPlannedAudit,
  onAddSchedule,
}) => {
  const [zoneFilter, setZoneFilter] = useState<ZoneId | 'ALL'>('ALL');
  const [onlyMine, setOnlyMine] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);

  // Add new schedule state
  const [newZone, setNewZone] = useState<ZoneId>('MF1');
  const [newSubLine, setNewSubLine] = useState<string>(ZONE_MAP.MF1.subLines[0].code);
  const [newAuditor, setNewAuditor] = useState<string>(ZONE_MAP.MF1.owners[0]);
  const [newFreq, setNewFreq] = useState<AuditFrequency>('Daily');
  const [newShift, setNewShift] = useState<ShiftCode>('A');
  const [newDueTime, setNewDueTime] = useState<string>('08:00');

  const filteredSchedules = useMemo(() => {
    return schedules
      .filter((s) => (zoneFilter === 'ALL' ? true : s.zoneId === zoneFilter))
      .filter((s) => (!onlyMine ? true : s.responsibleAuditor === activePerson))
      .sort((a, b) => {
        const order = { OVERDUE: 0, DUE_TODAY: 1, UPCOMING: 2, COMPLETED: 3 };
        return order[a.status] - order[b.status];
      });
  }, [schedules, zoneFilter, onlyMine, activePerson]);

  // Per-Auditor Accountability Summary Table
  const accountabilitySummary = useMemo(() => {
    const map = new Map<
      string,
      { auditor: string; zones: Set<string>; planned: number; completed: number; overdueToday: number; dueToday: number }
    >();
    for (const s of schedules) {
      const existing = map.get(s.responsibleAuditor) || {
        auditor: s.responsibleAuditor,
        zones: new Set<string>(),
        planned: 0,
        completed: 0,
        overdueToday: 0,
        dueToday: 0,
      };
      existing.zones.add(`${s.subLineCode}`);
      existing.planned += s.plannedCountThisMonth;
      existing.completed += s.completedCountThisMonth;
      if (s.status === 'OVERDUE') existing.overdueToday += 1;
      if (s.status === 'DUE_TODAY') existing.dueToday += 1;
      map.set(s.responsibleAuditor, existing);
    }
    return Array.from(map.values()).sort((a, b) => {
      const aPct = a.planned ? a.completed / a.planned : 1;
      const bPct = b.planned ? b.completed / b.planned : 1;
      return aPct - bPct; // Lowest adherence at top for immediate Plant Head follow-up
    });
  }, [schedules]);

  const handleZoneSelectInForm = (z: ZoneId) => {
    setNewZone(z);
    setNewSubLine(ZONE_MAP[z].subLines[0].code);
    setNewAuditor(ZONE_MAP[z].owners[0]);
  };

  const handleCreateSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    const created: PlannedAuditSchedule = {
      id: `PLN-${Date.now().toString().slice(-3)}`,
      zoneId: newZone,
      subLineCode: newSubLine,
      responsibleAuditor: newAuditor,
      frequency: newFreq,
      shift: newShift,
      dueDate: getTodayDateStr(),
      dueTime: newDueTime,
      completedCountThisMonth: 0,
      plannedCountThisMonth: newFreq === 'Shift-Wise' ? 30 : newFreq === 'Daily' ? 15 : newFreq === 'Weekly' ? 4 : 2,
      status: 'DUE_TODAY',
    };
    onAddSchedule(created);
    setShowAddForm(false);
  };

  const overdueCount = schedules.filter((s) => s.status === 'OVERDUE').length;
  const dueTodayCount = schedules.filter((s) => s.status === 'DUE_TODAY').length;
  const completedCount = schedules.filter((s) => s.status === 'COMPLETED').length;
  const totalPlanned = schedules.reduce((sum, s) => sum + s.plannedCountThisMonth, 0);
  const totalCompleted = schedules.reduce((sum, s) => sum + s.completedCountThisMonth, 0);
  const overallAdherence = totalPlanned > 0 ? Math.round((totalCompleted / totalPlanned) * 100) : 100;

  return (
    <div className="space-y-3 pb-16 sm:pb-4">
      {/* KPI STRIP */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        <div className="mis-panel p-2.5" style={{ borderTop: '3px solid var(--blue)' }}>
          <div className="text-[9.5px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>
            Planned Adherence (MTD)
          </div>
          <div className="text-[20px] font-black tabular-nums mt-0.5" style={{ color: overallAdherence >= 90 ? 'var(--green)' : 'var(--amber)' }}>
            {overallAdherence}%
          </div>
          <div className="text-[10px] font-semibold tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {totalCompleted} / {totalPlanned} Audits Done
          </div>
        </div>

        <div className="mis-panel p-2.5" style={{ borderTop: '3px solid var(--green)' }}>
          <div className="text-[9.5px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>
            Completed Today
          </div>
          <div className="text-[20px] font-black tabular-nums mt-0.5" style={{ color: 'var(--green)' }}>
            {completedCount} / {schedules.length}
          </div>
        </div>

        <div className="mis-panel p-2.5" style={{ borderTop: '3px solid var(--amber)' }}>
          <div className="text-[9.5px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>
            Due Today
          </div>
          <div className="text-[20px] font-black tabular-nums mt-0.5" style={{ color: 'var(--amber)' }}>
            {dueTodayCount}
          </div>
        </div>

        <div className="mis-panel p-2.5" style={{ borderTop: '3px solid var(--red)' }}>
          <div className="text-[9.5px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>
            Overdue Planned Audits
          </div>
          <div className="text-[20px] font-black tabular-nums mt-0.5" style={{ color: overdueCount > 0 ? 'var(--red)' : 'var(--green)' }}>
            {overdueCount}
          </div>
        </div>
      </div>

      {/* PLANNED AUDIT SCHEDULE TABLE */}
      <section className="mis-panel overflow-hidden">
        <div className="mis-panel-header px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarClock className="w-4 h-4" style={{ color: 'var(--blue)' }} />
            <span className="text-[11.5px] font-extrabold uppercase">
              Planned 5S Audit Schedule & Zone Ownership Matrix
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setOnlyMine((v) => !v)}
              className="min-h-[30px] px-2.5 py-1 rounded text-[10px] font-extrabold border cursor-pointer"
              style={{
                backgroundColor: onlyMine ? 'var(--blue)' : 'var(--bg-input)',
                borderColor: onlyMine ? 'var(--blue)' : 'var(--border)',
                color: onlyMine ? '#ffffff' : 'var(--text-main)',
              }}
            >
              Assigned to Me ({schedules.filter((s) => s.responsibleAuditor === activePerson).length})
            </button>

            <select
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value as ZoneId | 'ALL')}
              className="min-h-[30px] px-2 py-1 text-[10.5px] font-bold mis-input"
              aria-label="Filter Schedule by Zone"
            >
              <option value="ALL">All Zones</option>
              {PRODUCTION_ZONES.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="min-h-[30px] px-2.5 py-1 rounded text-[10px] font-extrabold grad-primary inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Assign Planned Audit
            </button>
          </div>
        </div>

        {/* Inline Add Planned Schedule Form */}
        {showAddForm && (
          <form
            onSubmit={handleCreateSchedule}
            className="p-3 border-b grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-7 gap-2 items-end"
            style={{ backgroundColor: 'var(--blue-soft)', borderColor: 'var(--border)' }}
          >
            <div>
              <label className="block text-[9.5px] font-extrabold uppercase mb-1">Zone</label>
              <select
                value={newZone}
                onChange={(e) => handleZoneSelectInForm(e.target.value as ZoneId)}
                className="w-full h-[36px] px-2 text-[11px] font-bold mis-input"
              >
                {PRODUCTION_ZONES.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.shortName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[9.5px] font-extrabold uppercase mb-1">Sub-Line</label>
              <select
                value={newSubLine}
                onChange={(e) => setNewSubLine(e.target.value)}
                className="w-full h-[36px] px-2 text-[11px] font-bold mis-input"
              >
                {ZONE_MAP[newZone].subLines.map((sl) => (
                  <option key={sl.code} value={sl.code}>
                    {sl.code}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[9.5px] font-extrabold uppercase mb-1">Accountable Auditor</label>
              <select
                value={newAuditor}
                onChange={(e) => setNewAuditor(e.target.value)}
                className="w-full h-[36px] px-2 text-[11px] font-bold mis-input"
              >
                {PLANT_PERSONNEL.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[9.5px] font-extrabold uppercase mb-1">Frequency</label>
              <select
                value={newFreq}
                onChange={(e) => setNewFreq(e.target.value as AuditFrequency)}
                className="w-full h-[36px] px-2 text-[11px] font-bold mis-input"
              >
                <option value="Shift-Wise">Shift-Wise</option>
                <option value="Daily">Daily</option>
                <option value="Weekly">Weekly</option>
                <option value="Bi-Weekly">Bi-Weekly</option>
              </select>
            </div>
            <div>
              <label className="block text-[9.5px] font-extrabold uppercase mb-1">Shift / Due</label>
              <div className="flex gap-1">
                <select
                  value={newShift}
                  onChange={(e) => setNewShift(e.target.value as ShiftCode)}
                  className="w-16 h-[36px] px-1.5 text-[11px] font-bold mis-input"
                >
                  <option value="A">Sh A</option>
                  <option value="B">Sh B</option>
                  <option value="C">Sh C</option>
                </select>
                <input
                  type="time"
                  value={newDueTime}
                  onChange={(e) => setNewDueTime(e.target.value)}
                  className="flex-1 h-[36px] px-1.5 text-[11px] mis-input tabular-nums"
                />
              </div>
            </div>
            <div>
              <button
                type="submit"
                className="w-full h-[36px] px-3 rounded text-[11px] font-extrabold grad-green cursor-pointer"
              >
                Save Plan
              </button>
            </div>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="mis-table">
            <thead>
              <tr>
                <th>Plan ID</th>
                <th>Zone & Sub-Line</th>
                <th>Responsible Auditor (Accountable)</th>
                <th>Frequency</th>
                <th>Shift / Due</th>
                <th className="text-right">MTD Completion</th>
                <th className="text-right">Adherence %</th>
                <th>Status</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredSchedules.map((s) => {
                const z = ZONE_MAP[s.zoneId];
                const adherence = s.plannedCountThisMonth > 0
                  ? Math.round((s.completedCountThisMonth / s.plannedCountThisMonth) * 100)
                  : 100;
                return (
                  <tr key={s.id}>
                    <td className="font-extrabold tabular-nums" style={{ color: 'var(--blue)' }}>
                      {s.id}
                    </td>
                    <td className="whitespace-nowrap">
                      <span className="font-extrabold">{s.subLineCode}</span>
                      <span className="ml-1.5 text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        ({z.shortName})
                      </span>
                    </td>
                    <td className="font-bold">{s.responsibleAuditor}</td>
                    <td className="font-semibold whitespace-nowrap">{s.frequency}</td>
                    <td className="tabular-nums whitespace-nowrap">
                      Shift {s.shift} · {s.dueTime}
                    </td>
                    <td className="text-right tabular-nums font-bold">
                      {s.completedCountThisMonth} / {s.plannedCountThisMonth}
                    </td>
                    <td
                      className="text-right tabular-nums font-black"
                      style={{
                        color: adherence >= 90 ? 'var(--green)' : adherence >= 75 ? 'var(--amber)' : 'var(--red)',
                      }}
                    >
                      {adherence}%
                    </td>
                    <td>
                      <StatusBadge status={s.status} />
                    </td>
                    <td className="text-right">
                      {s.status === 'COMPLETED' ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold" style={{ color: 'var(--green)' }}>
                          <CheckCircle2 className="w-3.5 h-3.5" /> Done
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onStartPlannedAudit(s)}
                          className="min-h-[32px] px-2.5 py-1 rounded text-[10px] font-extrabold grad-primary inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <ClipboardCheck className="w-3.5 h-3.5" /> Start Planned Audit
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

      {/* AUDITOR ACCOUNTABILITY SCOREBOARD TABLE */}
      <section className="mis-panel overflow-hidden">
        <div className="mis-panel-header px-3 py-2 flex items-center gap-2">
          <UserCheck className="w-4 h-4" style={{ color: 'var(--green)' }} />
          <span className="text-[11px] font-extrabold uppercase">
            Planned Audit Accountability Scoreboard (By Assigned Owner)
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="mis-table">
            <thead>
              <tr>
                <th>Accountable Person</th>
                <th>Assigned Sub-Lines</th>
                <th className="text-right">Planned (MTD)</th>
                <th className="text-right">Completed</th>
                <th className="text-right">Overdue Now</th>
                <th className="text-right">Due Today</th>
                <th className="text-right">Accountability Score</th>
              </tr>
            </thead>
            <tbody>
              {accountabilitySummary.map((row) => {
                const pct = row.planned > 0 ? Math.round((row.completed / row.planned) * 100) : 100;
                return (
                  <tr key={row.auditor}>
                    <td className="font-extrabold">{row.auditor}</td>
                    <td className="text-[10.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                      {Array.from(row.zones).join(', ')}
                    </td>
                    <td className="text-right tabular-nums font-bold">{row.planned}</td>
                    <td className="text-right tabular-nums font-bold">{row.completed}</td>
                    <td
                      className="text-right tabular-nums font-black"
                      style={{ color: row.overdueToday > 0 ? 'var(--red)' : 'var(--green)' }}
                    >
                      {row.overdueToday}
                    </td>
                    <td className="text-right tabular-nums font-bold">{row.dueToday}</td>
                    <td className="text-right tabular-nums">
                      <StatusBadge
                        status={pct >= 95 && row.overdueToday === 0 ? 'GREEN' : pct >= 85 ? 'AMBER' : 'RED'}
                        label={`${pct}%`}
                      />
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
