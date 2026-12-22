import React, { useMemo, useState } from 'react';
import { Flame, Grid3X3 } from 'lucide-react';
import { AuditRecord, CapaTicket, FiveSCategory, ZoneId } from '../types/audit';
import {
  ALL_SUBLINES,
  computeTicketTat,
  FIVE_S_CHECKLIST,
  getContinuousHeatStyle,
  PRODUCTION_ZONES,
} from '../data/zones';

interface MinifactoryHeatMapProps {
  audits: AuditRecord[];
  capas: CapaTicket[];
  onSelectSubLine: (zoneId: ZoneId, subLineCode: string) => void;
  compact?: boolean;
}

export const MinifactoryHeatMap: React.FC<MinifactoryHeatMapProps> = ({
  audits,
  capas,
  onSelectSubLine,
  compact = false,
}) => {
  const [metricMode, setMetricMode] = useState<'COMBINED' | 'AUDIT_ONLY'>('COMBINED');
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const latestBySubLine = useMemo(() => {
    const map = new Map<string, AuditRecord>();
    const sorted = [...audits].sort(
      (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
    );
    for (const a of sorted) {
      if (!map.has(a.subLineCode)) map.set(a.subLineCode, a);
    }
    return map;
  }, [audits]);

  const mfHeatData = useMemo(() => {
    return PRODUCTION_ZONES.map((zone) => {
      const cells = zone.subLines.map((sl) => {
        const latest = latestBySubLine.get(sl.code) || null;
        const lineCapas = capas.filter((c) => c.subLineCode === sl.code);
        const openCapas = lineCapas.filter((c) => c.status !== 'VERIFIED_CLOSED').length;
        const tatMark = lineCapas.length
          ? Math.round(lineCapas.reduce((s, t) => s + computeTicketTat(t).tatMark, 0) / lineCapas.length)
          : null;

        const auditScore = latest ? latest.effectiveScorePct : null;
        const combinedScore =
          auditScore !== null
            ? tatMark !== null
              ? Number((auditScore * 0.7 + tatMark * 0.3).toFixed(1))
              : Number(auditScore.toFixed(1))
            : null;

        const displayScore = metricMode === 'COMBINED' ? combinedScore : auditScore;
        const gatePassed = latest ? latest.criticalGatePassed : true;

        return {
          code: sl.code,
          name: sl.name,
          zoneId: zone.id,
          owner: sl.defaultOwner,
          score: displayScore,
          auditScore,
          tatMark,
          gatePassed,
          openCapas,
          heat: getContinuousHeatStyle(displayScore, gatePassed),
        };
      });

      const scoredCells = cells.filter((c) => c.score !== null);
      const mfAvg = scoredCells.length
        ? Number((scoredCells.reduce((s, c) => s + (c.score || 0), 0) / scoredCells.length).toFixed(1))
        : null;

      const dist = {
        optimal: cells.filter((c) => c.heat.band === 'OPTIMAL').length,
        watch: cells.filter((c) => c.heat.band === 'WATCH').length,
        warning: cells.filter((c) => c.heat.band === 'WARNING').length,
        critical: cells.filter((c) => c.heat.band === 'CRITICAL').length,
        pending: cells.filter((c) => c.heat.band === 'PENDING').length,
      };

      // Per-5S Pillar Averages across all latest cell audits in this Minifactory
      const zoneLatestAudits = zone.subLines
        .map((sl) => latestBySubLine.get(sl.code))
        .filter((a): a is AuditRecord => Boolean(a));

      const pillarScores = FIVE_S_CHECKLIST.map((item) => {
        const vals = zoneLatestAudits
          .map((a) => a.items.find((i) => i.category === item.category)?.score)
          .filter((v): v is number => v !== undefined);
        const avgFive = vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : null;
        const pct = avgFive !== null ? Number(((avgFive / 5) * 100).toFixed(1)) : null;
        return {
          category: item.category as Exclude<FiveSCategory, 'CRITICAL_GATE'>,
          avgFive: avgFive !== null ? Number(avgFive.toFixed(1)) : null,
          pct,
          heat: getContinuousHeatStyle(pct, true),
        };
      });

      const gatePassPct = zoneLatestAudits.length
        ? Number(
            (
              (zoneLatestAudits.filter((a) => a.criticalGatePassed).length / zoneLatestAudits.length) *
              100
            ).toFixed(0)
          )
        : null;

      return {
        zone,
        cells,
        mfAvg,
        mfHeat: getContinuousHeatStyle(mfAvg, true),
        dist,
        pillarScores,
        gatePassPct,
      };
    });
  }, [latestBySubLine, capas, metricMode]);

  const plantDist = useMemo(() => {
    const allCells = mfHeatData.flatMap((m) => m.cells);
    return {
      total: ALL_SUBLINES.length,
      optimal: allCells.filter((c) => c.heat.band === 'OPTIMAL').length,
      watch: allCells.filter((c) => c.heat.band === 'WATCH').length,
      warning: allCells.filter((c) => c.heat.band === 'WARNING').length,
      critical: allCells.filter((c) => c.heat.band === 'CRITICAL').length,
      pending: allCells.filter((c) => c.heat.band === 'PENDING').length,
    };
  }, [mfHeatData]);

  const hoveredCell = useMemo(() => {
    if (!hoveredKey) return null;
    for (const mf of mfHeatData) {
      const found = mf.cells.find((c) => c.code === hoveredKey);
      if (found) return found;
    }
    return null;
  }, [hoveredKey, mfHeatData]);

  return (
    <div className="space-y-3">
      {/* HEADER BAR + CONTINUOUS HEAT SPECTRUM LEGEND */}
      <div
        className="px-3 py-2 rounded border flex flex-wrap items-center justify-between gap-2.5"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-2">
          <Flame className="w-4 h-4 shrink-0" style={{ color: '#ea580c' }} />
          <div>
            <div className="text-[11.5px] font-extrabold uppercase">
              Minifactory Audit Score Distribution Heat Map ({plantDist.total} Cells)
            </div>
            <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
              {hoveredCell
                ? `${hoveredCell.code} (${hoveredCell.name}) · 5S: ${hoveredCell.auditScore ?? '--'}% · TAT: ${hoveredCell.tatMark ?? 100} · Open CAPA: ${hoveredCell.openCapas}`
                : 'Hover any heat tile for 5S + TAT breakdown · Click cell to launch audit'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Continuous Heat Gradient Scale */}
          <div className="flex items-center gap-1.5 text-[9.5px] font-extrabold">
            <span style={{ color: '#dc2626' }}>70%</span>
            <div
              className="w-36 h-3 rounded-sm border"
              style={{
                borderColor: 'rgba(15,23,42,0.2)',
                background:
                  'linear-gradient(90deg, #dc2626 0%, #ea580c 28%, #f59e0b 54%, #65a30d 78%, #15803d 100%)',
              }}
              title="Continuous Audit Score Heat Scale (70% Critical to 100% Optimal)"
            />
            <span style={{ color: '#15803d' }}>100%</span>
            <span className="ml-1 inline-flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
              <span className="w-2.5 h-2.5 rounded-xs inline-block bg-slate-300 border border-slate-400" /> Pending
            </span>
          </div>

          <div className="inline-flex rounded border overflow-hidden" style={{ borderColor: 'var(--border)' }}>
            <button
              type="button"
              onClick={() => setMetricMode('COMBINED')}
              className="px-2 py-1 text-[10px] font-extrabold cursor-pointer"
              style={{
                backgroundColor: metricMode === 'COMBINED' ? 'var(--topbar-bg)' : 'var(--bg-input)',
                color: metricMode === 'COMBINED' ? '#ffffff' : 'var(--text-main)',
              }}
            >
              5S + TAT %
            </button>
            <button
              type="button"
              onClick={() => setMetricMode('AUDIT_ONLY')}
              className="px-2 py-1 text-[10px] font-extrabold cursor-pointer"
              style={{
                backgroundColor: metricMode === 'AUDIT_ONLY' ? 'var(--topbar-bg)' : 'var(--bg-input)',
                color: metricMode === 'AUDIT_ONLY' ? '#ffffff' : 'var(--text-main)',
              }}
            >
              5S Audit %
            </button>
          </div>
        </div>
      </div>

      {/* PLANT-WIDE DISTRIBUTION SUMMARY RIBBON */}
      <div className="grid grid-cols-5 gap-1.5 text-center">
        {[
          { label: 'Optimal (≥90%)', count: plantDist.optimal, color: '#15803d', bg: 'rgba(21,128,61,0.12)' },
          { label: 'Watch (85–89%)', count: plantDist.watch, color: '#65a30d', bg: 'rgba(101,163,13,0.14)' },
          { label: 'Warning (78–84%)', count: plantDist.warning, color: '#ea580c', bg: 'rgba(234,88,12,0.13)' },
          { label: 'Critical (<78%)', count: plantDist.critical, color: '#dc2626', bg: 'rgba(220,38,38,0.13)' },
          { label: 'Pending / Unaudited', count: plantDist.pending, color: '#475569', bg: 'rgba(148,163,184,0.18)' },
        ].map((b) => (
          <div
            key={b.label}
            className="rounded border px-2 py-1.5"
            style={{ backgroundColor: b.bg, borderColor: 'var(--border)' }}
          >
            <div className="text-[15px] font-black tabular-nums leading-none" style={{ color: b.color }}>
              {b.count}
            </div>
            <div className="text-[9px] font-extrabold uppercase mt-0.5 truncate" style={{ color: b.color }}>
              {b.label}
            </div>
          </div>
        ))}
      </div>

      {/* 4 MINIFACTORY SPATIAL CELL HEAT CLUSTERS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {mfHeatData.map((mf) => {
          const total = Math.max(1, mf.cells.length);
          return (
            <div
              key={mf.zone.id}
              className="rounded border overflow-hidden"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-panel)' }}
            >
              {/* Minifactory Header */}
              <div
                className="px-2.5 py-1.5 border-b flex items-center justify-between gap-2"
                style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11.5px] font-black truncate">{mf.zone.name}</span>
                    {mf.zone.isEsdZone && (
                      <span
                        className="px-1 py-0.5 rounded text-[8.5px] font-black text-white"
                        style={{ backgroundColor: 'var(--topbar-bg)' }}
                      >
                        ESD
                      </span>
                    )}
                  </div>
                  <div className="text-[9.5px] font-semibold truncate" style={{ color: 'var(--text-muted)' }}>
                    Mgr: {mf.zone.mfManager.split(' (')[0]} · {mf.cells.length} Cells
                  </div>
                </div>

                <div
                  className="px-2 py-0.5 rounded font-black text-[12px] tabular-nums shrink-0 border"
                  style={{
                    backgroundColor: mf.mfHeat.bg,
                    color: mf.mfHeat.text,
                    borderColor: mf.mfHeat.border,
                  }}
                >
                  {mf.mfAvg !== null ? `${mf.mfAvg.toFixed(1)}%` : 'N/A'}
                </div>
              </div>

              {/* Score Distribution Heat Bar for this Minifactory */}
              <div className="px-2.5 pt-2">
                <div className="flex h-2.5 w-full rounded-sm overflow-hidden border" style={{ borderColor: 'var(--border)' }}>
                  {mf.dist.optimal > 0 && (
                    <div
                      style={{ width: `${(mf.dist.optimal / total) * 100}%`, backgroundColor: '#15803d' }}
                      title={`Optimal ≥90%: ${mf.dist.optimal}`}
                    />
                  )}
                  {mf.dist.watch > 0 && (
                    <div
                      style={{ width: `${(mf.dist.watch / total) * 100}%`, backgroundColor: '#84cc16' }}
                      title={`Watch 85–89%: ${mf.dist.watch}`}
                    />
                  )}
                  {mf.dist.warning > 0 && (
                    <div
                      style={{ width: `${(mf.dist.warning / total) * 100}%`, backgroundColor: '#f59e0b' }}
                      title={`Warning 78–84%: ${mf.dist.warning}`}
                    />
                  )}
                  {mf.dist.critical > 0 && (
                    <div
                      style={{ width: `${(mf.dist.critical / total) * 100}%`, backgroundColor: '#dc2626' }}
                      title={`Critical <78%: ${mf.dist.critical}`}
                    />
                  )}
                  {mf.dist.pending > 0 && (
                    <div
                      style={{ width: `${(mf.dist.pending / total) * 100}%`, backgroundColor: '#cbd5e1' }}
                      title={`Pending: ${mf.dist.pending}`}
                    />
                  )}
                </div>
                <div className="flex items-center justify-between text-[9px] font-bold mt-1" style={{ color: 'var(--text-muted)' }}>
                  <span>
                    <strong style={{ color: '#15803d' }}>{mf.dist.optimal}</strong> ≥90% ·{' '}
                    <strong style={{ color: '#65a30d' }}>{mf.dist.watch}</strong> 85–89% ·{' '}
                    <strong style={{ color: '#ea580c' }}>{mf.dist.warning}</strong> 78–84% ·{' '}
                    <strong style={{ color: '#dc2626' }}>{mf.dist.critical}</strong> &lt;78%
                  </span>
                  {mf.dist.pending > 0 && <span>{mf.dist.pending} Pending</span>}
                </div>
              </div>

              {/* Cell-by-Cell Heat Tiles */}
              <div className="p-2.5 grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                {mf.cells.map((cell) => (
                  <button
                    key={cell.code}
                    type="button"
                    onMouseEnter={() => setHoveredKey(cell.code)}
                    onMouseLeave={() => setHoveredKey(null)}
                    onClick={() => onSelectSubLine(cell.zoneId, cell.code)}
                    className="rounded border px-2 py-1.5 text-left transition-transform hover:scale-[1.02] cursor-pointer relative"
                    style={{
                      backgroundColor: cell.heat.bg,
                      color: cell.heat.text,
                      borderColor: cell.heat.border,
                    }}
                    title={`${cell.code} — ${cell.name}: ${cell.score !== null ? `${cell.score.toFixed(1)}%` : 'Unaudited'}`}
                  >
                    <div className="text-[10px] font-extrabold truncate leading-tight">{cell.code}</div>
                    <div className="text-[13px] font-black tabular-nums leading-tight mt-0.5">
                      {cell.score !== null ? `${cell.score.toFixed(1)}%` : 'N/A'}
                    </div>
                    {cell.openCapas > 0 && (
                      <span
                        className="absolute top-1 right-1 px-1 rounded text-[8px] font-black bg-black/45 text-white tabular-nums"
                        title={`${cell.openCapas} Open CAPA(s)`}
                      >
                        {cell.openCapas}!
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* TABULAR 5S PILLAR × MINIFACTORY HEAT MATRIX (shown in full view or toggleable) */}
      {!compact && (
        <div className="rounded border overflow-hidden" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-panel)' }}>
          <div
            className="px-3 py-1.5 border-b flex items-center justify-between"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center gap-1.5">
              <Grid3X3 className="w-3.5 h-3.5" style={{ color: 'var(--blue)' }} />
              <span className="text-[11px] font-extrabold uppercase">
                5S Pillar × Minifactory Heat Matrix (Average Score per Pillar)
              </span>
            </div>
            <span className="text-[10px] font-semibold" style={{ color: 'var(--text-muted)' }}>
              Red = Needs Immediate Gemba Focus · Green = Golden Standard
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="mis-table">
              <thead>
                <tr>
                  <th>Minifactory</th>
                  {FIVE_S_CHECKLIST.map((p) => (
                    <th key={p.category} className="text-center">
                      {p.number}. {p.title}
                    </th>
                  ))}
                  <th className="text-center">Critical Gate</th>
                  <th className="text-center">Overall Heat</th>
                </tr>
              </thead>
              <tbody>
                {mfHeatData.map((mf) => (
                  <tr key={mf.zone.id}>
                    <td className="font-extrabold whitespace-nowrap">
                      {mf.zone.name}
                      <div className="text-[9.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                        {mf.zone.mfManager.split(' (')[0]}
                      </div>
                    </td>
                    {mf.pillarScores.map((ps) => (
                      <td key={ps.category} className="p-1 text-center">
                        <div
                          className="rounded px-2 py-1.5 font-black tabular-nums text-[11px]"
                          style={{ backgroundColor: ps.heat.bg, color: ps.heat.text }}
                        >
                          {ps.pct !== null ? `${ps.pct}%` : '--'}
                          {ps.avgFive !== null && (
                            <span className="block text-[8.5px] font-bold opacity-90">{ps.avgFive}/5</span>
                          )}
                        </div>
                      </td>
                    ))}
                    <td className="p-1 text-center">
                      {(() => {
                        const gateHeat = getContinuousHeatStyle(mf.gatePassPct, true);
                        return (
                          <div
                            className="rounded px-2 py-1.5 font-black tabular-nums text-[11px]"
                            style={{ backgroundColor: gateHeat.bg, color: gateHeat.text }}
                          >
                            {mf.gatePassPct !== null ? `${mf.gatePassPct}%` : '--'}
                          </div>
                        );
                      })()}
                    </td>
                    <td className="p-1 text-center">
                      <div
                        className="rounded px-2 py-1.5 font-black tabular-nums text-[11.5px]"
                        style={{ backgroundColor: mf.mfHeat.bg, color: mf.mfHeat.text }}
                      >
                        {mf.mfAvg !== null ? `${mf.mfAvg.toFixed(1)}%` : '--'}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
