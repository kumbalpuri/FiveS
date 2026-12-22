import React, { useState } from 'react';
import { CheckCircle2, Clock, Lock, Wrench, X } from 'lucide-react';
import { CapaTicket, CapturedPhoto } from '../types/audit';
import { computeTicketTat, ZONE_MAP } from '../data/zones';
import { LiveCameraCapture } from './LiveCameraCapture';

interface CapaClosureModalProps {
  ticket: CapaTicket;
  beforePhoto?: CapturedPhoto;
  onClose: () => void;
  onConfirmClosure: (ticketId: string, afterPhoto: CapturedPhoto, closureNotes: string, closedBy: string) => void;
  onInspectPhoto: (src: string, title: string, subtitle?: string) => void;
}

export const CapaClosureModal: React.FC<CapaClosureModalProps> = ({
  ticket,
  beforePhoto,
  onClose,
  onConfirmClosure,
  onInspectPhoto,
}) => {
  const zone = ZONE_MAP[ticket.zoneId];
  const [afterPhoto, setAfterPhoto] = useState<CapturedPhoto | null>(null);
  const [closureNotes, setClosureNotes] = useState('');
  const [closedBy, setClosedBy] = useState(
    ticket.status === 'ESCALATED_TO_MANAGER' ? ticket.mfManagerName : ticket.assignedOwner
  );

  const liveTat = computeTicketTat(ticket);
  const canClose = Boolean(afterPhoto) && closureNotes.trim().length >= 5;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!afterPhoto || !canClose) return;
    onConfirmClosure(ticket.id, afterPhoto, closureNotes.trim(), closedBy.trim() || ticket.assignedOwner);
  };

  const isEscalated = ticket.status === 'ESCALATED_TO_MANAGER';

  return (
    <div
      className="fixed inset-0 z-50 mis-modal-backdrop flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Submit After Photo for Verification"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="mis-modal w-full max-w-4xl max-h-[94vh] flex flex-col overflow-hidden my-auto"
      >
        <div className="mis-panel-header px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Wrench className="w-5 h-5 shrink-0" style={{ color: 'var(--green)' }} />
            <div className="min-w-0">
              <div className="text-[12.5px] font-extrabold truncate">
                {isEscalated ? 'Minifactory Manager Escalated Closure' : 'Shift Team Leader Closure Proof'} — {ticket.id} ({ticket.subLineCode} · {zone.shortName})
              </div>
              <div className="text-[10px] truncate" style={{ color: 'var(--text-muted)' }}>
                {isEscalated
                  ? `Escalated by ${ticket.escalatedBy || ticket.verifierName} · Upload After photo to route to 5S Coordinator (${ticket.coordinatorName})`
                  : `Upload live watermarked "After" photo to stop TAT clock and route to Shift ${ticket.shift} Supervisor (${ticket.verifierName})`}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded border cursor-pointer"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-main)' }}
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3.5 overflow-y-auto space-y-3">
          {/* Issue & Live TAT Banner */}
          <div
            className="p-2.5 rounded border flex flex-wrap items-center justify-between gap-3 text-[11px]"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}
          >
            <div className="space-y-0.5 flex-1 min-w-[220px]">
              <div className="font-extrabold" style={{ color: 'var(--orange)' }}>
                {ticket.categoryLabel} · {ticket.auditType === 'PLANNED' ? 'Auditor' : 'Initiator'}: {ticket.initiatorName} · Verifier: {ticket.verifierName.split(' (')[0]}
              </div>
              <div className="font-semibold">{ticket.description}</div>
              {ticket.escalationReason && (
                <div className="text-[10.5px] font-extrabold" style={{ color: 'var(--red)' }}>
                  Escalation Note: {ticket.escalationReason}
                </div>
              )}
            </div>

            <div
              className="px-3 py-1.5 rounded border text-right shrink-0"
              style={{
                backgroundColor: liveTat.isOverdue ? 'rgba(220, 38, 38, 0.1)' : 'var(--blue-soft)',
                borderColor: liveTat.isOverdue ? 'var(--red)' : 'var(--blue)',
              }}
            >
              <div className="text-[9px] font-extrabold uppercase flex items-center justify-end gap-1" style={{ color: 'var(--text-muted)' }}>
                <Clock className="w-3 h-3" /> LIVE TAT CLOCK
              </div>
              <div
                className="text-[13px] font-black tabular-nums"
                style={{ color: liveTat.isOverdue ? 'var(--red)' : 'var(--blue)' }}
              >
                {liveTat.formattedActual} / {liveTat.formattedTarget}
              </div>
              <div className="text-[9.5px] font-bold">
                Projected TAT Mark: {liveTat.tatMark}/100
              </div>
            </div>
          </div>

          <LiveCameraCapture
            zoneId={ticket.zoneId}
            shift={ticket.shift}
            auditorName={closedBy}
            label={`Mandatory AFTER Photo — Work Completed (${ticket.id})`}
            badgeType="AFTER"
            capturedPhoto={afterPhoto}
            onCapture={setAfterPhoto}
            showGoldenStandard
            customReferencePhoto={beforePhoto?.dataUrl || zone.goldenStandardPhoto}
            customReferenceTitle={`ORIGINAL "BEFORE" PHOTO (${ticket.initiatorName})`}
            customReferenceCaption={
              beforePhoto
                ? `Captured ${beforePhoto.displayTimestamp} · ${ticket.description}`
                : ticket.description
            }
            compact
            onInspectPhoto={onInspectPhoto}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[9.5px] font-extrabold uppercase mb-1" style={{ color: 'var(--text-muted)' }}>
                Responsible Person Completing Work
              </label>
              <input
                type="text"
                value={closedBy}
                onChange={(e) => setClosedBy(e.target.value)}
                className="w-full min-h-[40px] px-2.5 py-1.5 text-[11px] font-bold mis-input"
                required
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[9.5px] font-extrabold uppercase mb-1" style={{ color: 'var(--text-muted)' }}>
                Work Completed Remarks (Mandatory)
              </label>
              <input
                type="text"
                value={closureNotes}
                onChange={(e) => setClosureNotes(e.target.value)}
                className="w-full min-h-[40px] px-2.5 py-1.5 text-[11px] mis-input"
                placeholder="Explain exact action taken so Initiator can verify and close..."
                required
              />
            </div>
          </div>
        </div>

        <div
          className="px-4 py-2.5 border-t flex flex-wrap items-center justify-between gap-2"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-1.5 text-[10.5px] font-bold">
            {canClose ? (
              <span className="inline-flex items-center gap-1" style={{ color: 'var(--green)' }}>
                <CheckCircle2 className="w-4 h-4" /> After Photo Captured · Will send to {ticket.initiatorName} for Verification
              </span>
            ) : (
              <span className="inline-flex items-center gap-1" style={{ color: 'var(--amber)' }}>
                <Lock className="w-4 h-4" /> Capture live After Photo & enter completion remarks
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-3.5 py-1.5 rounded text-[11px] font-bold border cursor-pointer"
              style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-main)' }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canClose}
              className="min-h-[40px] px-4 py-1.5 rounded text-[11px] font-extrabold grad-green cursor-pointer disabled:opacity-40"
            >
              Submit Work Done & Stop TAT Clock
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
