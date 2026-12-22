import React from 'react';
import { ZoneStatus } from '../types/audit';

export type BadgeVariant =
  | ZoneStatus
  | 'OPEN'
  | 'OVERDUE'
  | 'CLOSED'
  | 'PASS'
  | 'FAIL'
  | 'MISMATCH'
  | 'PLANNED'
  | 'RANDOM'
  | 'OPEN_PENDING_CLOSURE'
  | 'PENDING_VERIFICATION'
  | 'ESCALATED_TO_MANAGER'
  | 'VERIFIED_CLOSED'
  | 'EXPRESS'
  | 'ON_TIME'
  | 'DELAYED'
  | 'CRITICAL_BREACH'
  | 'IN_PROGRESS'
  | 'ESCALATED'
  | 'COMPLETED'
  | 'DUE_TODAY'
  | 'UPCOMING'
  | 'DEVIATION';

interface StatusBadgeProps {
  status: BadgeVariant;
  label?: string;
  size?: 'sm' | 'md';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, label, size = 'sm' }) => {
  const styles: Record<string, { bg: string; color: string; border: string; defaultText: string }> = {
    GREEN: { bg: 'rgba(22, 163, 74, 0.14)', color: 'var(--green)', border: 'rgba(22, 163, 74, 0.45)', defaultText: 'GREEN · ≥90%' },
    PASS: { bg: 'rgba(22, 163, 74, 0.14)', color: 'var(--green)', border: 'rgba(22, 163, 74, 0.45)', defaultText: 'PASS' },
    CLOSED: { bg: 'rgba(22, 163, 74, 0.14)', color: 'var(--green)', border: 'rgba(22, 163, 74, 0.45)', defaultText: 'CLOSED' },
    VERIFIED_CLOSED: { bg: 'rgba(22, 163, 74, 0.16)', color: 'var(--green)', border: 'rgba(22, 163, 74, 0.48)', defaultText: 'VERIFIED & CLOSED' },
    COMPLETED: { bg: 'rgba(22, 163, 74, 0.14)', color: 'var(--green)', border: 'rgba(22, 163, 74, 0.45)', defaultText: 'COMPLETED' },
    EXPRESS: { bg: 'rgba(22, 163, 74, 0.16)', color: 'var(--green)', border: 'rgba(22, 163, 74, 0.5)', defaultText: 'EXPRESS (+2)' },
    ON_TIME: { bg: 'rgba(2, 132, 199, 0.14)', color: 'var(--cyan)', border: 'rgba(2, 132, 199, 0.45)', defaultText: 'ON-TIME (90)' },
    AMBER: { bg: 'rgba(217, 119, 6, 0.15)', color: 'var(--amber)', border: 'rgba(217, 119, 6, 0.48)', defaultText: 'AMBER · 75–89%' },
    OPEN: { bg: 'rgba(217, 119, 6, 0.15)', color: 'var(--amber)', border: 'rgba(217, 119, 6, 0.48)', defaultText: 'OPEN' },
    OPEN_PENDING_CLOSURE: { bg: 'rgba(234, 88, 12, 0.15)', color: 'var(--orange)', border: 'rgba(234, 88, 12, 0.48)', defaultText: 'WITH SHIFT TL' },
    PENDING_VERIFICATION: { bg: 'rgba(37, 99, 235, 0.14)', color: 'var(--blue)', border: 'rgba(37, 99, 235, 0.45)', defaultText: 'SHIFT SUP VERIFY' },
    ESCALATED_TO_MANAGER: { bg: 'rgba(220, 38, 38, 0.18)', color: 'var(--red)', border: 'rgba(220, 38, 38, 0.55)', defaultText: 'ESCALATED · MF MGR' },
    ESCALATED: { bg: 'rgba(220, 38, 38, 0.18)', color: 'var(--red)', border: 'rgba(220, 38, 38, 0.55)', defaultText: 'ESCALATED (-10)' },
    DUE_TODAY: { bg: 'rgba(217, 119, 6, 0.15)', color: 'var(--amber)', border: 'rgba(217, 119, 6, 0.48)', defaultText: 'DUE TODAY' },
    DELAYED: { bg: 'rgba(234, 88, 12, 0.16)', color: 'var(--orange)', border: 'rgba(234, 88, 12, 0.48)', defaultText: 'DELAYED (-5)' },
    IN_PROGRESS: { bg: 'rgba(2, 132, 199, 0.12)', color: 'var(--cyan)', border: 'rgba(2, 132, 199, 0.4)', defaultText: 'IN SHIFT WINDOW' },
    RED: { bg: 'rgba(220, 38, 38, 0.15)', color: 'var(--red)', border: 'rgba(220, 38, 38, 0.48)', defaultText: 'RED · <75%' },
    FAIL: { bg: 'rgba(220, 38, 38, 0.16)', color: 'var(--red)', border: 'rgba(220, 38, 38, 0.5)', defaultText: 'FAILED GATE' },
    OVERDUE: { bg: 'rgba(220, 38, 38, 0.16)', color: 'var(--red)', border: 'rgba(220, 38, 38, 0.5)', defaultText: 'OVERDUE' },
    CRITICAL_BREACH: { bg: 'rgba(220, 38, 38, 0.18)', color: 'var(--red)', border: 'rgba(220, 38, 38, 0.55)', defaultText: 'TAT BREACH (-10)' },
    MISMATCH: { bg: 'rgba(124, 58, 237, 0.15)', color: 'var(--purple)', border: 'rgba(124, 58, 237, 0.48)', defaultText: 'MISMATCH -20' },
    PLANNED: { bg: 'rgba(37, 99, 235, 0.14)', color: 'var(--blue)', border: 'rgba(37, 99, 235, 0.42)', defaultText: 'PLANNED' },
    RANDOM: { bg: 'rgba(124, 58, 237, 0.14)', color: 'var(--purple)', border: 'rgba(124, 58, 237, 0.42)', defaultText: 'RANDOM' },
    UPCOMING: { bg: 'rgba(100, 116, 139, 0.14)', color: 'var(--text-muted)', border: 'rgba(100, 116, 139, 0.4)', defaultText: 'UPCOMING' },
    PENDING: { bg: 'rgba(100, 116, 139, 0.14)', color: 'var(--text-muted)', border: 'rgba(100, 116, 139, 0.4)', defaultText: 'PENDING' },
    DEVIATION: { bg: 'rgba(234, 88, 12, 0.16)', color: 'var(--orange)', border: 'rgba(234, 88, 12, 0.48)', defaultText: 'SCORE < 4' },
  };

  const cfg = styles[status] || styles.PENDING;
  const paddingClass = size === 'md' ? 'px-2.5 py-1 text-[10.5px]' : 'px-1.5 py-0.5 text-[9.5px]';

  return (
    <span
      className={`inline-flex items-center font-extrabold uppercase tracking-wide rounded whitespace-nowrap shrink-0 ${paddingClass}`}
      style={{
        backgroundColor: cfg.bg,
        color: cfg.color,
        border: `1px solid ${cfg.border}`,
      }}
    >
      {label || cfg.defaultText}
    </span>
  );
};
