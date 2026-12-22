import React, { useMemo, useState } from 'react';
import { BarChart3, ChevronLeft, ChevronRight, Flame, Map, Printer, Radar, TrendingUp } from 'lucide-react';
import { AuditRecord, CapaTicket, ZoneId } from '../types/audit';
import { ALL_SUBLINES, computeTicketTat, getContinuousHeatStyle, getFloorMapFillColor } from '../data/zones';
import { MinifactoryHeatMap } from './MinifactoryHeatMap';

export type AnalyticsChartView = 'FLOOR_MAP' | 'BAR_STATUS' | 'HEAT_MAP' | 'RADAR' | 'MNG_TREND';

export interface SubLineMetricRow {
  subLineCode: string;
  subLineName: string;
  zoneId: ZoneId;
  owner: string;
  auditScore: number | null;
  tatMark: number | null;
  combinedScore: number | null;
  criticalGatePassed: boolean;
  openCount: number;
  mapRect: { x: number; y: number; w: number; h: number };
}

interface PlantVisualAnalyticsProps {
  audits: AuditRecord[];
  capas: CapaTicket[];
  selectedDate: string;
  activeView: AnalyticsChartView;
  onChangeView: (view: AnalyticsChartView) => void;
  onSelectSubLine: (zoneId: ZoneId, subLineCode: string) => void;
  onExportCsv: () => void;
}

export const PlantVisualAnalytics: React.FC<PlantVisualAnalyticsProps> = ({
  audits,
  capas,
  selectedDate,
  activeView,
  onChangeView,
  onSelectSubLine,
  onExportCsv,
}) => {
  const [periodOffset, setPeriodOffset] = useState(0);
  const [barTargetPct, setBarTargetPct] = useState(90);
  const [barZoneFilter, setBarZoneFilter] = useState<ZoneId | 'ALL'>('ALL');
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const [mapHeatGradient, setMapHeatGradient] = useState<boolean>(false);

  const periodLabel = useMemo(() => {
    const [yStr, mStr] = selectedDate.split('-');
    const base = new Date(Number(yStr) || 2026, (Number(mStr) || 12) - 1 + periodOffset, 1);
    const mm = String(base.getMonth() + 1).padStart(2, '0');
    return `${mm} / ${base.getFullYear()}`;
  }, [selectedDate, periodOffset]);

  // Compute live 28-cell sub-line metrics combining 5S Audit Score (70%) + TAT Score (30%)
  const subLineRows = useMemo<SubLineMetricRow[]>(() => {
    const sortedAudits = [...audits].sort(
      (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
    );

    return ALL_SUBLINES.map((sl) => {
      const latest = sortedAudits.find((a) => a.subLineCode === sl.code) || null;
      const lineCapas = capas.filter((c) => c.subLineCode === sl.code);
      const openCount = lineCapas.filter((c) => c.status !== 'VERIFIED_CLOSED').length;

      let tatMark: number | null = null;
      if (lineCapas.length > 0) {
        const sumTat = lineCapas.reduce((acc, t) => acc + computeTicketTat(t).tatMark, 0);
        tatMark = Number((sumTat / lineCapas.length).toFixed(2));
      }

      const auditScore = latest ? latest.effectiveScorePct : null;
      const combinedScore =
        auditScore !== null
          ? tatMark !== null
            ? Number((auditScore * 0.7 + tatMark * 0.3).toFixed(2))
            : Number(auditScore.toFixed(2))
          : null;

      return {
        subLineCode: sl.code,
        subLineName: sl.name,
        zoneId: sl.zoneId,
        owner: sl.defaultOwner,
        auditScore,
        tatMark,
        combinedScore,
        criticalGatePassed: latest ? latest.criticalGatePassed : true,
        openCount,
        mapRect: sl.mapRect,
      };
    });
  }, [audits, capas]);

  const rankedRows = useMemo(() => {
    return [...subLineRows].sort((a, b) => (b.combinedScore ?? -1) - (a.combinedScore ?? -1));
  }, [subLineRows]);

  const barRows = useMemo(() => {
    return rankedRows
      .filter((r) => r.combinedScore !== null)
      .filter((r) => (barZoneFilter === 'ALL' ? true : r.zoneId === barZoneFilter));
  }, [rankedRows, barZoneFilter]);

  const hoveredRow = useMemo(
    () => (hoveredCode ? subLineRows.find((r) => r.subLineCode === hoveredCode) || null : null),
    [hoveredCode, subLineRows]
  );

  // Split ranked list into 2 side-by-side columns just like Attachment 2!
  const half = Math.ceil(rankedRows.length / 2);
  const leftRankRows = rankedRows.slice(0, half);
  const rightRankRows = rankedRows.slice(half);

  const plantAvg = useMemo(() => {
    const valid = subLineRows.filter((r) => r.combinedScore !== null);
    if (!valid.length) return 0;
    return Number((valid.reduce((s, r) => s + (r.combinedScore || 0), 0) / valid.length).toFixed(2));
  }, [subLineRows]);

  const avgTatScore = useMemo(() => {
    if (!capas.length) return 100;
    return Math.round(capas.reduce((s, c) => s + computeTicketTat(c).tatMark, 0) / capas.length);
  }, [capas]);

  const trendPoints = useMemo(
    () => [
      { label: '01', actual: 89.4 },
      { label: '02', actual: 90.2 },
      { label: '03', actual: 91.0 },
      { label: '04', actual: 90.6 },
      { label: '05', actual: 91.5 },
      { label: '06', actual: 92.1 },
      { label: '07', actual: 91.4 },
      { label: '08', actual: 92.3 },
      { label: '09', actual: 91.8 },
      { label: '10', actual: 92.5 },
      { label: '11', actual: 92.1 },
      { label: '12', actual: plantAvg || 91.5 },
    ],
    [plantAvg]
  );

  // Radar geometry for all audited sub-lines
  const radarRows = useMemo(() => rankedRows.filter((r) => r.combinedScore !== null), [rankedRows]);
  const radarData = useMemo(() => {
    const cx = 290;
    const cy = 240;
    const maxR = 175;
    const minVal = 70;
    const maxVal = 100;
    const n = Math.max(3, radarRows.length);

    const getPoint = (idx: number, val: number) => {
      const angle = (Math.PI * 2 * idx) / n - Math.PI / 2;
      const norm = Math.max(0, Math.min(1, (val - minVal) / (maxVal - minVal)));
      const r = norm * maxR;
      return {
        x: cx + r * Math.cos(angle),
        y: cy + r * Math.sin(angle),
        labelX: cx + (maxR + 30) * Math.cos(angle),
        labelY: cy + (maxR + 18) * Math.sin(angle),
      };
    };

    return {
      cx,
      cy,
      maxR,
      getPoint,
      actualPts: radarRows.map((r, i) => getPoint(i, r.combinedScore ?? 75)),
      targetPts: radarRows.map((_, i) => getPoint(i, 90)),
      topPts: radarRows.map((_, i) => getPoint(i, 95)),
    };
  }, [radarRows]);

  const getScoreTextColor = (score: number | null, passed: boolean) => {
    if (score === null) return 'var(--text-muted)';
    if (!passed || score < 78) return '#dc3d24';
    if (score < 90) return '#d97706';
    return '#1ea01d';
  };

  return (
    <section className="mis-panel overflow-hidden">
      {/* Compact Sub-View Tab Strip */}
      <div className="mis-panel-header px-3 py-1.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => onChangeView('FLOOR_MAP')}
            className="min-h-[30px] px-2.5 py-1 rounded text-[10.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor: activeView === 'FLOOR_MAP' ? 'var(--topbar-bg)' : 'var(--bg-input)',
              color: activeView === 'FLOOR_MAP' ? '#ffffff' : 'var(--text-main)',
              border: `1px solid ${activeView === 'FLOOR_MAP' ? 'var(--topbar-bg)' : 'var(--border)'}`,
            }}
          >
            <Map className="w-3.5 h-3.5" /> Plant Floor Map & Ranking
          </button>
          <button
            type="button"
            onClick={() => onChangeView('BAR_STATUS')}
            className="min-h-[30px] px-2.5 py-1 rounded text-[10.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor: activeView === 'BAR_STATUS' ? 'var(--topbar-bg)' : 'var(--bg-input)',
              color: activeView === 'BAR_STATUS' ? '#ffffff' : 'var(--text-main)',
              border: `1px solid ${activeView === 'BAR_STATUS' ? 'var(--topbar-bg)' : 'var(--border)'}`,
            }}
          >
            <BarChart3 className="w-3.5 h-3.5" /> 5S Status Bars
          </button>
          <button
            type="button"
            onClick={() => onChangeView('HEAT_MAP')}
            className="min-h-[30px] px-2.5 py-1 rounded text-[10.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor: activeView === 'HEAT_MAP' ? 'var(--topbar-bg)' : 'var(--bg-input)',
              color: activeView === 'HEAT_MAP' ? '#ffffff' : 'var(--text-main)',
              border: `1px solid ${activeView === 'HEAT_MAP' ? 'var(--topbar-bg)' : 'var(--border)'}`,
            }}
          >
            <Flame className="w-3.5 h-3.5" /> Score Heat Map
          </button>
          <button
            type="button"
            onClick={() => onChangeView('RADAR')}
            className="min-h-[30px] px-2.5 py-1 rounded text-[10.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor: activeView === 'RADAR' ? 'var(--topbar-bg)' : 'var(--bg-input)',
              color: activeView === 'RADAR' ? '#ffffff' : 'var(--text-main)',
              border: `1px solid ${activeView === 'RADAR' ? 'var(--topbar-bg)' : 'var(--border)'}`,
            }}
          >
            <Radar className="w-3.5 h-3.5" /> Results Radar
          </button>
          <button
            type="button"
            onClick={() => onChangeView('MNG_TREND')}
            className="min-h-[30px] px-2.5 py-1 rounded text-[10.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor: activeView === 'MNG_TREND' ? 'var(--topbar-bg)' : 'var(--bg-input)',
              color: activeView === 'MNG_TREND' ? '#ffffff' : 'var(--text-main)',
              border: `1px solid ${activeView === 'MNG_TREND' ? 'var(--topbar-bg)' : 'var(--border)'}`,
            }}
          >
            <TrendingUp className="w-3.5 h-3.5" /> MNG Report Trend
          </button>
        </div>

        <button
          type="button"
          onClick={onExportCsv}
          className="h-[30px] px-2.5 rounded text-[10.5px] font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
          style={{ backgroundColor: '#2563eb' }}
          title="Export Report CSV / Print View"
        >
          <Printer className="w-3.5 h-3.5" /> Export / Print
        </button>
      </div>

      {/* ========================================================================
          VIEW 1: ATTACHMENT 2 EXACT LAYOUT — PERIOD STEPPER + ARCHITECTURAL PLANT
          FLOOR MAP (LEFT) + DUAL-COLUMN RANKED SCOREBOARD TABLE (RIGHT)
      ======================================================================== */}
      {activeView === 'FLOOR_MAP' && (
        <div className="p-3 space-y-2.5">
          {/* Centered Period Switcher Bar (< 12 / 2026 >) matching Attachment 2 */}
          <div className="flex items-center justify-between gap-2">
            <div className="text-[10.5px] font-bold" style={{ color: 'var(--text-muted)' }}>
              Plant Overall: <span className="font-black tabular-nums" style={{ color: 'var(--green)' }}>{plantAvg.toFixed(2)}%</span> · Click any zone cell to audit
            </div>

            <div className="flex items-center gap-5">
              <button
                type="button"
                onClick={() => setPeriodOffset((p) => p - 1)}
                className="w-7 h-7 rounded flex items-center justify-center hover:bg-slate-200/70 cursor-pointer"
                aria-label="Previous Month"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <span className="text-[20px] font-extrabold tracking-tight tabular-nums select-none">
                {periodLabel}
              </span>
              <button
                type="button"
                onClick={() => setPeriodOffset((p) => p + 1)}
                className="w-7 h-7 rounded flex items-center justify-center hover:bg-slate-200/70 cursor-pointer"
                aria-label="Next Month"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMapHeatGradient((v) => !v)}
                className="px-2 py-0.5 rounded border text-[10px] font-extrabold cursor-pointer inline-flex items-center gap-1"
                style={{
                  backgroundColor: mapHeatGradient ? 'rgba(234, 88, 12, 0.14)' : 'var(--bg-input)',
                  borderColor: mapHeatGradient ? '#ea580c' : 'var(--border)',
                  color: mapHeatGradient ? '#ea580c' : 'var(--text-main)',
                }}
              >
                <Flame className="w-3 h-3" /> {mapHeatGradient ? 'Heat Gradient: ON' : 'Heat Gradient'}
              </button>
              <span className="text-[10px] font-bold hidden sm:inline" style={{ color: 'var(--text-muted)' }}>
                28 Cells · 70% 5S + 30% TAT
              </span>
            </div>
          </div>

          {/* 2-Panel Split: Architectural Plant Blueprint Map (Left) + Dual-Column Ranked Scoreboard (Right) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-start">
            {/* LEFT PANEL: ARCHITECTURAL PLANT BLUEPRINT MAP */}
            <div className="xl:col-span-7 relative">
              <div
                className="rounded border overflow-x-auto bg-white relative"
                style={{ borderColor: '#334155', backgroundColor: 'var(--bg-panel)' }}
              >
                <svg
                  viewBox="0 0 760 630"
                  className="w-full h-auto min-w-[540px] block"
                  role="img"
                  aria-label="5S Central Plant Floor Layout Map"
                >
                  {/* Crisp architectural floor canvas */}
                  <rect x="0" y="0" width="760" height="630" fill="var(--bg-panel)" />

                  {/* Subtle structural corridor / hall outlines matching Attachment 2 */}
                  <rect x="94" y="14" width="28" height="222" fill="#e67e17" stroke="#1e293b" strokeWidth="1" opacity="0.92" />
                  <text x="108" y="128" textAnchor="middle" fontSize="8" fontWeight="800" fill="#0f172a" transform="rotate(-90 108 128)">
                    AISLE-W
                  </text>

                  {/* Top-Right Storage Canopy Block */}
                  <rect x="652" y="18" width="66" height="162" fill="#2ea812" stroke="#1e293b" strokeWidth="1" />
                  <text x="685" y="102" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#0f172a">
                    FG Canopy
                  </text>

                  {/* Compact Office / Corridor Strips at Bottom Left (like A1-1.patro in Attachment 2) */}
                  <rect x="100" y="566" width="248" height="24" fill="#2ea812" stroke="#1e293b" strokeWidth="1" />
                  <text x="224" y="581" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#0f172a">
                    Plant Ops & Tier-2 Standup Zone
                  </text>

                  {/* 28 Interactive Sub-Line / Zone Cells */}
                  {subLineRows.map((row) => {
                    const fill = mapHeatGradient
                      ? getContinuousHeatStyle(row.combinedScore, row.criticalGatePassed).bg
                      : getFloorMapFillColor(row.combinedScore, row.criticalGatePassed);
                    const { x, y, w, h } = row.mapRect;
                    const isHovered = hoveredCode === row.subLineCode;
                    const fontSize = w < 62 ? 8.5 : w < 90 ? 9.5 : 10.5;
                    return (
                      <g
                        key={row.subLineCode}
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredCode(row.subLineCode)}
                        onMouseLeave={() => setHoveredCode(null)}
                        onClick={() => onSelectSubLine(row.zoneId, row.subLineCode)}
                      >
                        <rect
                          x={x}
                          y={y}
                          width={w}
                          height={h}
                          fill={fill}
                          stroke={isHovered ? '#0f172a' : '#263241'}
                          strokeWidth={isHovered ? '2.5' : '1.1'}
                          opacity={isHovered ? 1 : 0.96}
                        />
                        <text
                          x={x + w / 2}
                          y={y + h / 2 - (h > 42 ? 4 : 0)}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fontSize={fontSize}
                          fontWeight="800"
                          fill="#0b1220"
                        >
                          {row.subLineCode}
                        </text>
                        {h > 42 && (
                          <text
                            x={x + w / 2}
                            y={y + h / 2 + 11}
                            textAnchor="middle"
                            dominantBaseline="middle"
                            fontSize="8.5"
                            fontWeight="800"
                            fill="rgba(11,18,32,0.82)"
                          >
                            {row.combinedScore !== null ? `${row.combinedScore.toFixed(1)}%` : 'N/A'}
                          </text>
                        )}
                      </g>
                    );
                  })}

                  {/* Exact Attachment 2 Bottom-Right 4-Band Color Scale Legend (70% | 80% | 90% | 100%) */}
                  <g transform="translate(506, 586)">
                    <rect x="0" y="0" width="58" height="28" fill="#dc3d24" stroke="#1e293b" strokeWidth="0.8" />
                    <text x="29" y="18" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#0f172a">70%</text>

                    <rect x="58" y="0" width="58" height="28" fill="#e67e17" stroke="#1e293b" strokeWidth="0.8" />
                    <text x="87" y="18" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#0f172a">80%</text>

                    <rect x="116" y="0" width="58" height="28" fill="#eb9f15" stroke="#1e293b" strokeWidth="0.8" />
                    <text x="145" y="18" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#0f172a">90%</text>

                    <rect x="174" y="0" width="64" height="28" fill="#2ea812" stroke="#1e293b" strokeWidth="0.8" />
                    <text x="206" y="18" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#0f172a">100%</text>
                  </g>
                </svg>

                {/* Live Hover Inspection Strip inside Map Footer */}
                <div
                  className="px-3 py-1.5 border-t flex flex-wrap items-center justify-between gap-2 text-[10.5px]"
                  style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}
                >
                  {hoveredRow ? (
                    <>
                      <span className="font-extrabold">
                        {hoveredRow.subLineCode} ({hoveredRow.subLineName}) · Owner: {hoveredRow.owner.split(' (')[0]}
                      </span>
                      <span className="font-black tabular-nums" style={{ color: getScoreTextColor(hoveredRow.combinedScore, hoveredRow.criticalGatePassed) }}>
                        5S: {hoveredRow.auditScore ?? '--'}% · TAT: {hoveredRow.tatMark ?? 100} · Combined: {hoveredRow.combinedScore !== null ? `${hoveredRow.combinedScore.toFixed(2)}%` : 'Pending'}
                      </span>
                    </>
                  ) : (
                    <>
                      <span style={{ color: 'var(--text-muted)' }}>
                        Hover any shop-floor block for live 5S + TAT breakdown · Click to launch audit
                      </span>
                      <span className="font-bold" style={{ color: 'var(--text-muted)' }}>
                        Grey = Scheduled / Unaudited
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* RIGHT PANEL: EXACT ATTACHMENT 2 DUAL-COLUMN RANKED SCOREBOARD TABLE */}
            <div className="xl:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[
                { rows: leftRankRows, offset: 0 },
                { rows: rightRankRows, offset: half },
              ].map((col, colIdx) => (
                <div
                  key={colIdx}
                  className="rounded border overflow-hidden"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-panel)' }}
                >
                  <table className="mis-table">
                    <thead>
                      <tr>
                        <th className="w-9 text-center">No.</th>
                        <th>5S Zone</th>
                        <th className="text-right">Score</th>
                      </tr>
                    </thead>
                    <tbody>
                      {col.rows.map((r, idx) => {
                        const rank = col.offset + idx + 1;
                        const textColor = getScoreTextColor(r.combinedScore, r.criticalGatePassed);
                        const isHov = hoveredCode === r.subLineCode;
                        return (
                          <tr
                            key={r.subLineCode}
                            onMouseEnter={() => setHoveredCode(r.subLineCode)}
                            onMouseLeave={() => setHoveredCode(null)}
                            onClick={() => onSelectSubLine(r.zoneId, r.subLineCode)}
                            className="cursor-pointer"
                            style={{
                              backgroundColor: isHov
                                ? 'var(--blue-soft)'
                                : idx % 2 === 1
                                  ? 'var(--bg-card)'
                                  : 'var(--bg-panel)',
                            }}
                          >
                            <td className="text-center font-bold tabular-nums text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                              {rank}
                            </td>
                            <td className="font-bold text-[10.5px] truncate max-w-[115px]" title={r.subLineName}>
                              {r.subLineCode}
                            </td>
                            <td className="text-right font-black tabular-nums text-[10.5px]" style={{ color: textColor }}>
                              {r.combinedScore !== null ? `${r.combinedScore.toFixed(2)}%` : 'N/A'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================
          VIEW 2: ATTACHMENT 1 EXACT LAYOUT — 5S STATUS RANKED BAR CHART
          (Filter bar + Vivid Green / Red Vertical Bars + Target Line + Angled Labels)
      ======================================================================== */}
      {activeView === 'BAR_STATUS' && (
        <div className="p-3 space-y-3">
          {/* Attachment 1 Top Filter Block ("Filter -> Period: 12/2026") */}
          <div
            className="px-3 py-2 rounded border flex flex-wrap items-center justify-between gap-3"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}
          >
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-[12px] font-extrabold">Filter</span>
              <div className="flex items-center gap-1.5">
                <label className="text-[10.5px] font-bold" style={{ color: 'var(--text-muted)' }}>
                  Period:
                </label>
                <div className="inline-flex items-center rounded border overflow-hidden" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-input)' }}>
                  <button
                    type="button"
                    onClick={() => setPeriodOffset((p) => p - 1)}
                    className="px-1.5 py-1 hover:bg-slate-100 cursor-pointer"
                    aria-label="Previous Period"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-2 text-[11px] font-extrabold tabular-nums">{periodLabel}</span>
                  <button
                    type="button"
                    onClick={() => setPeriodOffset((p) => p + 1)}
                    className="px-1.5 py-1 hover:bg-slate-100 cursor-pointer"
                    aria-label="Next Period"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <label className="text-[10.5px] font-bold" style={{ color: 'var(--text-muted)' }}>
                  Zone Group:
                </label>
                <select
                  value={barZoneFilter}
                  onChange={(e) => setBarZoneFilter(e.target.value as ZoneId | 'ALL')}
                  className="h-[28px] px-2 text-[10.5px] font-bold mis-input"
                >
                  <option value="ALL">All Plant Zones ({barRows.length})</option>
                  <option value="MF1">MF1 - Pumps</option>
                  <option value="MF2">MF2 - EGR & Actuators</option>
                  <option value="MF3">MF3 - ETB (ESD)</option>
                  <option value="MACH">Machining Shop (CNC)</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <label className="text-[10.5px] font-bold" style={{ color: 'var(--text-muted)' }}>
                  Target Line:
                </label>
                <select
                  value={barTargetPct}
                  onChange={(e) => setBarTargetPct(Number(e.target.value))}
                  className="h-[28px] px-2 text-[10.5px] font-bold mis-input tabular-nums"
                >
                  <option value={85}>85%</option>
                  <option value={90}>90% (Plant Std)</option>
                  <option value={95}>95% (Excellence)</option>
                </select>
              </div>
            </div>

            <div className="text-[10.5px] font-bold tabular-nums">
              <span style={{ color: '#1ca325' }}>
                {barRows.filter((r) => (r.combinedScore ?? 0) >= barTargetPct && r.criticalGatePassed).length} Above Target
              </span>
              {' · '}
              <span style={{ color: '#dc3522' }}>
                {barRows.filter((r) => (r.combinedScore ?? 0) < barTargetPct || !r.criticalGatePassed).length} Below Target
              </span>
            </div>
          </div>

          {/* Centered Title & Legend matching Attachment 1 */}
          <div className="text-center space-y-1">
            <div className="text-[13px] font-extrabold">Results for {periodLabel}</div>
            <div className="flex items-center justify-center gap-4 text-[10.5px] font-bold">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-5 h-2.5 inline-block bg-slate-800" /> Target ({barTargetPct}%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-5 h-2.5 inline-block" style={{ backgroundColor: '#1ca325' }} /> Results ≥ Target (%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-5 h-2.5 inline-block" style={{ backgroundColor: '#dc3522' }} /> Below Target (%)
              </span>
            </div>
          </div>

          {/* Tall Full-Width Ranked Green/Red Vertical Bar Chart with 45° Angled Labels */}
          <div className="overflow-x-auto rounded border p-2" style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border)' }}>
            {(() => {
              const count = Math.max(1, barRows.length);
              const chartLeft = 52;
              const chartTop = 18;
              const chartH = 310;
              const chartBottom = chartTop + chartH;
              const step = Math.max(30, Math.floor(1040 / count));
              const barW = Math.max(18, Math.min(34, step - 7));
              const svgW = Math.max(920, chartLeft + count * step + 30);
              const targetY = chartBottom - (barTargetPct / 100) * chartH;

              return (
                <svg
                  viewBox={`0 0 ${svgW} 435`}
                  className="w-full h-auto min-w-[740px] block"
                  role="img"
                  aria-label="5S Status Ranked Bar Chart"
                >
                  {/* 0% to 100% Horizontal Grid Lines every 10% */}
                  {[0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((tick) => {
                    const y = chartBottom - (tick / 100) * chartH;
                    return (
                      <g key={tick}>
                        <line x1={chartLeft} y1={y} x2={svgW - 14} y2={y} stroke="var(--border)" strokeWidth="1" />
                        <text
                          x={chartLeft - 8}
                          y={y + 4}
                          textAnchor="end"
                          fontSize="10"
                          fontWeight="700"
                          fill="var(--text-muted)"
                        >
                          {tick}%
                        </text>
                      </g>
                    );
                  })}

                  {/* Vertical Bars Sorted Descending */}
                  {barRows.map((row, idx) => {
                    const val = row.combinedScore ?? 0;
                    const x = chartLeft + 8 + idx * step;
                    const h = (val / 100) * chartH;
                    const y = chartBottom - h;
                    const passed = val >= barTargetPct && row.criticalGatePassed;
                    const fill = passed ? '#1ca325' : '#dc3522';

                    return (
                      <g
                        key={row.subLineCode}
                        className="cursor-pointer hover:opacity-85"
                        onClick={() => onSelectSubLine(row.zoneId, row.subLineCode)}
                      >
                        <title>
                          {row.subLineCode} ({row.subLineName}) — Final: {val.toFixed(2)}% | 5S: {row.auditScore}% | TAT: {row.tatMark ?? 100}
                        </title>
                        <rect x={x} y={y} width={barW} height={h} fill={fill} />
                        {/* Value above bar when fewer bars or hovered */}
                        {count <= 16 && (
                          <text
                            x={x + barW / 2}
                            y={y - 5}
                            textAnchor="middle"
                            fontSize="9.5"
                            fontWeight="800"
                            fill="var(--text-main)"
                          >
                            {val.toFixed(0)}%
                          </text>
                        )}
                        {/* 45-degree angled X-axis label matching Attachment 1 */}
                        <text
                          x={x + barW / 2}
                          y={chartBottom + 12}
                          textAnchor="end"
                          fontSize="10"
                          fontWeight="700"
                          fill="var(--text-main)"
                          transform={`rotate(-48 ${x + barW / 2} ${chartBottom + 12})`}
                        >
                          {row.subLineCode}
                        </text>
                      </g>
                    );
                  })}

                  {/* Crisp Solid Dark Horizontal Target Reference Line */}
                  <line
                    x1={chartLeft}
                    y1={targetY}
                    x2={svgW - 14}
                    y2={targetY}
                    stroke="#1e293b"
                    strokeWidth="2.2"
                  />
                </svg>
              );
            })()}
          </div>
        </div>
      )}

      {/* VIEW 3: MINIFACTORY SCORE DISTRIBUTION HEAT MAP */}
      {activeView === 'HEAT_MAP' && (
        <div className="p-3">
          <MinifactoryHeatMap
            audits={audits}
            capas={capas}
            onSelectSubLine={onSelectSubLine}
          />
        </div>
      )}

      {/* VIEW 4: TARGET RADAR COMPARISON CHART */}
      {activeView === 'RADAR' && (
        <div className="p-3 grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
          <div className="lg:col-span-7 flex flex-col items-center">
            <div className="flex items-center gap-4 text-[10.5px] font-extrabold mb-1">
              <span className="inline-flex items-center gap-1.5" style={{ color: '#2563eb' }}>
                <span className="w-4 h-1 inline-block" style={{ backgroundColor: '#2563eb' }} /> Results (%)
              </span>
              <span className="inline-flex items-center gap-1.5" style={{ color: '#16a34a' }}>
                <span className="w-4 h-1 inline-block" style={{ backgroundColor: '#16a34a' }} /> Top (95%)
              </span>
              <span className="inline-flex items-center gap-1.5" style={{ color: '#dc2626' }}>
                <span className="w-4 h-1 inline-block" style={{ backgroundColor: '#dc2626' }} /> Target (90%)
              </span>
            </div>

            <svg viewBox="0 0 580 480" className="w-full max-w-[540px] h-auto" role="img" aria-label="5S Target Radar Chart">
              {[75, 80, 85, 90, 95, 100].map((ringVal) => {
                const r = ((ringVal - 70) / 30) * radarData.maxR;
                return (
                  <g key={ringVal}>
                    <circle cx={radarData.cx} cy={radarData.cy} r={r} fill="none" stroke="var(--border)" strokeWidth="1" />
                    <text x={radarData.cx + 4} y={radarData.cy - r + 10} fontSize="9" fontWeight="700" fill="var(--text-muted)">
                      {ringVal}%
                    </text>
                  </g>
                );
              })}

              {radarRows.map((row, idx) => {
                const outer = radarData.getPoint(idx, 100);
                return (
                  <g key={row.subLineCode}>
                    <line x1={radarData.cx} y1={radarData.cy} x2={outer.x} y2={outer.y} stroke="var(--border)" strokeWidth="0.8" />
                    <text
                      x={outer.labelX}
                      y={outer.labelY}
                      textAnchor="middle"
                      fontSize="8.5"
                      fontWeight="800"
                      fill="var(--text-main)"
                      className="cursor-pointer"
                      onClick={() => onSelectSubLine(row.zoneId, row.subLineCode)}
                    >
                      {row.subLineCode}
                    </text>
                  </g>
                );
              })}

              <polygon points={radarData.topPts.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#16a34a" strokeWidth="2" />
              <polygon points={radarData.targetPts.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#dc2626" strokeWidth="2" />
              <polygon points={radarData.actualPts.map((p) => `${p.x},${p.y}`).join(' ')} fill="rgba(37,99,235,0.12)" stroke="#2563eb" strokeWidth="2.2" />
              {radarData.actualPts.map((p, i) => (
                <circle key={i} cx={p.x} cy={p.y} r="3" fill="#2563eb" />
              ))}
            </svg>
          </div>

          <div className="lg:col-span-5 rounded border overflow-hidden max-h-[420px] overflow-y-auto" style={{ borderColor: 'var(--border)' }}>
            <table className="mis-table">
              <thead>
                <tr>
                  <th>5S Zone</th>
                  <th className="text-right">Actual</th>
                  <th className="text-right">vs 90%</th>
                  <th className="text-right">vs 95%</th>
                </tr>
              </thead>
              <tbody>
                {radarRows.map((r) => {
                  const val = r.combinedScore ?? 0;
                  const d90 = val - 90;
                  const d95 = val - 95;
                  return (
                    <tr key={r.subLineCode}>
                      <td className="font-bold">{r.subLineCode}</td>
                      <td className="text-right tabular-nums font-black">{val.toFixed(1)}%</td>
                      <td className="text-right tabular-nums font-extrabold" style={{ color: d90 >= 0 ? 'var(--green)' : 'var(--red)' }}>
                        {d90 >= 0 ? `+${d90.toFixed(1)}%` : `${d90.toFixed(1)}%`}
                      </td>
                      <td className="text-right tabular-nums font-bold" style={{ color: d95 >= 0 ? 'var(--green)' : 'var(--text-muted)' }}>
                        {d95 >= 0 ? `+${d95.toFixed(1)}%` : `${d95.toFixed(1)}%`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 4: MNG REPORT TREND */}
      {activeView === 'MNG_TREND' && (
        <div className="p-3 grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
          <div className="lg:col-span-8 rounded border p-2.5" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11.5px] font-extrabold">Plant 5S & TAT Trend Over Time ({periodLabel})</span>
              <div className="flex items-center gap-3 text-[10px] font-bold">
                <span className="inline-flex items-center gap-1" style={{ color: '#0284c7' }}>
                  <span className="w-3.5 h-1 inline-block" style={{ backgroundColor: '#0284c7' }} /> Plant Actual
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-3.5 h-0.5 inline-block border-b-2 border-dashed border-slate-800" /> Target (90%)
                </span>
              </div>
            </div>

            <svg viewBox="0 0 640 215" className="w-full h-auto" role="img" aria-label="Plant Trend Chart">
              {[80, 85, 90, 95, 100].map((v) => {
                const y = 180 - ((v - 75) / 25) * 155;
                return (
                  <g key={v}>
                    <line x1="42" y1={y} x2="620" y2={y} stroke="var(--border)" strokeWidth="1" />
                    <text x="36" y={y + 4} textAnchor="end" fontSize="9.5" fontWeight="700" fill="var(--text-muted)">
                      {v}%
                    </text>
                  </g>
                );
              })}
              <line x1="42" y1={180 - ((90 - 75) / 25) * 155} x2="620" y2={180 - ((90 - 75) / 25) * 155} stroke="#0f172a" strokeWidth="2" strokeDasharray="6 4" />
              <polyline
                fill="none"
                stroke="#0284c7"
                strokeWidth="2.8"
                points={trendPoints
                  .map((pt, i) => `${58 + i * 50},${180 - ((Math.max(75, Math.min(100, pt.actual)) - 75) / 25) * 155}`)
                  .join(' ')}
              />
              {trendPoints.map((pt, i) => {
                const x = 58 + i * 50;
                const y = 180 - ((Math.max(75, Math.min(100, pt.actual)) - 75) / 25) * 155;
                return (
                  <g key={pt.label}>
                    <circle cx={x} cy={y} r="4" fill="#0284c7" stroke="#ffffff" strokeWidth="1.5" />
                    <text x={x} y={y - 8} textAnchor="middle" fontSize="9" fontWeight="800" fill="var(--text-main)">
                      {pt.actual.toFixed(1)}%
                    </text>
                    <text x={x} y="200" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--text-muted)">
                      M{pt.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="lg:col-span-4 space-y-2.5">
            <div className="p-3 rounded border text-center" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
              <div className="text-[10px] font-extrabold uppercase" style={{ color: 'var(--text-muted)' }}>
                Plant Combined Score
              </div>
              <div className="text-[28px] font-black tabular-nums mt-0.5" style={{ color: 'var(--green)' }}>
                {plantAvg.toFixed(2)}%
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded border text-center" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
                <div className="text-[9.5px] font-extrabold uppercase" style={{ color: 'var(--text-muted)' }}>
                  Avg TAT Score
                </div>
                <div className="text-[20px] font-black tabular-nums mt-0.5" style={{ color: 'var(--blue)' }}>
                  {avgTatScore}/100
                </div>
              </div>
              <div className="p-2.5 rounded border text-center" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
                <div className="text-[9.5px] font-extrabold uppercase" style={{ color: 'var(--text-muted)' }}>
                  Cells ≥ 90%
                </div>
                <div className="text-[20px] font-black tabular-nums mt-0.5" style={{ color: 'var(--green)' }}>
                  {subLineRows.filter((r) => (r.combinedScore ?? 0) >= 90).length}/{subLineRows.length}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
