import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert, X } from 'lucide-react';
import {
  AuditRecord,
  CapturedPhoto,
  FiveSCategory,
  GembaOverrideRecord,
  ShiftCode,
  ZoneId,
} from '../types/audit';
import { FIVE_S_CHECKLIST, getCategoryLabel, ZONE_MAP } from '../data/zones';
import { LiveCameraCapture } from './LiveCameraCapture';

interface GembaOverrideModalProps {
  zoneId: ZoneId;
  latestAudit: AuditRecord | null;
  shift: ShiftCode;
  plantHeadName: string;
  photos: Record<string, CapturedPhoto>;
  onClose: () => void;
  onSubmitOverride: (payload: {
    outcome: 'CONFIRMED' | 'MISMATCH_PENALTY';
    categoryFlagged?: FiveSCategory;
    counterPhoto: CapturedPhoto;
    remarks: string;
    assignedOwner: string;
    plantHeadName: string;
  }) => void;
  onInspectPhoto: (src: string, title: string, subtitle?: string) => void;
}

export const GembaOverrideModal: React.FC<GembaOverrideModalProps> = ({
  zoneId,
  latestAudit,
  shift,
  plantHeadName,
  photos,
  onClose,
  onSubmitOverride,
  onInspectPhoto,
}) => {
  const zone = ZONE_MAP[zoneId];
  const [outcome, setOutcome] = useState<'MISMATCH_PENALTY' | 'CONFIRMED'>('MISMATCH_PENALTY');
  const [categoryFlagged, setCategoryFlagged] = useState<FiveSCategory>('SHINE');
  const [counterPhoto, setCounterPhoto] = useState<CapturedPhoto | null>(null);
  const [remarks, setRemarks] = useState('');
  const [assignedOwner, setAssignedOwner] = useState(zone.owners[0]);
  const [reviewerName, setReviewerName] = useState(plantHeadName);

  const supervisorPhoto = latestAudit ? photos[latestAudit.overviewPhotoId] : undefined;
  const projectedScore = latestAudit
    ? Math.max(0, latestAudit.effectiveScorePct - (outcome === 'MISMATCH_PENALTY' ? 20 : 0))
    : 0;

  const canSubmit =
    Boolean(counterPhoto) &&
    remarks.trim().length >= 5 &&
    reviewerName.trim().length >= 2;

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!counterPhoto || !canSubmit) return;
    onSubmitOverride({
      outcome,
      categoryFlagged: outcome === 'MISMATCH_PENALTY' ? categoryFlagged : undefined,
      counterPhoto,
      remarks: remarks.trim(),
      assignedOwner,
      plantHeadName: reviewerName.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 mis-modal-backdrop flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Gemba Spot-Check & Plant Head Override"
    >
      <form
        onSubmit={handleConfirm}
        onClick={(e) => e.stopPropagation()}
        className="mis-modal w-full max-w-4xl max-h-[94vh] flex flex-col overflow-hidden my-auto"
      >
        {/* Modal Header */}
        <div className="mis-panel-header px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldAlert className="w-5 h-5 shrink-0" style={{ color: 'var(--red)' }} />
            <div className="min-w-0">
              <div className="text-[12.5px] font-extrabold truncate">
                Gemba Spot-Check & Plant Head Override — {zone.name}
              </div>
              <div className="text-[10px] truncate" style={{ color: 'var(--text-muted)' }}>
                Verify Paper vs. Reality on the shop floor · Counter-photo automatically deducts 20 points on mismatch
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded border cursor-pointer"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-main)' }}
            aria-label="Close Gemba modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-3.5 overflow-y-auto space-y-3">
          {/* Supervisor Latest Audit Summary Banner */}
          <div
            className="p-2.5 rounded border flex flex-wrap items-center justify-between gap-3"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}
          >
            <div className="space-y-0.5">
              <div className="text-[9.5px] font-extrabold uppercase" style={{ color: 'var(--text-muted)' }}>
                LATEST SUPERVISOR SUBMISSION
              </div>
              {latestAudit ? (
                <div className="text-[11.5px] font-bold">
                  {latestAudit.auditorName} · Shift {latestAudit.shift} ({latestAudit.timing}) ·{' '}
                  <span className="tabular-nums font-extrabold" style={{ color: 'var(--cyan)' }}>
                    Current Score: {latestAudit.effectiveScorePct}%
                  </span>
                </div>
              ) : (
                <div className="text-[11px] font-bold" style={{ color: 'var(--amber)' }}>
                  No audit submitted yet today for {zone.shortName}. Gemba counter-photo will open a direct Plant Head CAPA ticket.
                </div>
              )}
            </div>

            {latestAudit && (
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <div className="text-[9px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>
                    POST-OVERRIDE SCORE
                  </div>
                  <div
                    className="text-[15px] font-black tabular-nums"
                    style={{
                      color:
                        projectedScore < 75
                          ? 'var(--red)'
                          : projectedScore < 90
                            ? 'var(--amber)'
                            : 'var(--green)',
                    }}
                  >
                    {projectedScore}% {outcome === 'MISMATCH_PENALTY' && <span className="text-[10.5px]">(-20 pts)</span>}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Outcome Toggle — Large Touch Targets */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setOutcome('MISMATCH_PENALTY')}
              className="min-h-[48px] p-2.5 rounded border text-left flex items-center gap-2.5 cursor-pointer transition-all"
              style={{
                backgroundColor:
                  outcome === 'MISMATCH_PENALTY' ? 'rgba(239, 68, 68, 0.16)' : 'var(--bg-input)',
                borderColor: outcome === 'MISMATCH_PENALTY' ? 'var(--red)' : 'var(--border)',
              }}
            >
              <AlertTriangle className="w-5 h-5 shrink-0" style={{ color: 'var(--red)' }} />
              <div>
                <div className="text-[11px] font-extrabold" style={{ color: outcome === 'MISMATCH_PENALTY' ? 'var(--red)' : 'var(--text-main)' }}>
                  Flag "Paper vs. Reality" Mismatch (-20 pts)
                </div>
                <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  Logs Supervisor Audit Mismatch & auto-opens High-Priority CAPA
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setOutcome('CONFIRMED')}
              className="min-h-[48px] p-2.5 rounded border text-left flex items-center gap-2.5 cursor-pointer transition-all"
              style={{
                backgroundColor:
                  outcome === 'CONFIRMED' ? 'rgba(16, 185, 129, 0.16)' : 'var(--bg-input)',
                borderColor: outcome === 'CONFIRMED' ? 'var(--green)' : 'var(--border)',
              }}
            >
              <CheckCircle2 className="w-5 h-5 shrink-0" style={{ color: 'var(--green)' }} />
              <div>
                <div className="text-[11px] font-extrabold" style={{ color: outcome === 'CONFIRMED' ? 'var(--green)' : 'var(--text-main)' }}>
                  Verify Floor Matches Audit Score (0 Deduction)
                </div>
                <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  Confirm supervisor scored accurately during Gemba walk
                </div>
              </div>
            </button>
          </div>

          {/* Live Counter-Photo Side-by-Side with Supervisor Submitted Photo or Golden Standard */}
          <LiveCameraCapture
            zoneId={zoneId}
            shift={latestAudit?.shift || shift}
            auditorName={reviewerName}
            label={
              outcome === 'MISMATCH_PENALTY'
                ? 'Mandatory Plant Head Counter-Photo (Paper vs. Reality)'
                : 'Plant Head Gemba Verification Photo'
            }
            badgeType={outcome === 'MISMATCH_PENALTY' ? 'OVERRIDE' : 'LIVE'}
            capturedPhoto={counterPhoto}
            onCapture={setCounterPhoto}
            showGoldenStandard
            customReferencePhoto={supervisorPhoto?.dataUrl || zone.goldenStandardPhoto}
            customReferenceTitle={
              supervisorPhoto
                ? `SUPERVISOR AUDIT PHOTO (${latestAudit?.auditorName})`
                : `GOLDEN STANDARD · ${zone.shortName}`
            }
            customReferenceCaption={
              supervisorPhoto
                ? `Submitted at ${supervisorPhoto.displayTimestamp} · Raw Score ${latestAudit?.rawScorePct}%`
                : zone.goldenStandardCaption
            }
            compact
            onInspectPhoto={onInspectPhoto}
          />

          {/* Details Form */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[9.5px] font-extrabold uppercase mb-1" style={{ color: 'var(--text-muted)' }}>
                Plant Head / Reviewer Name
              </label>
              <input
                type="text"
                value={reviewerName}
                onChange={(e) => setReviewerName(e.target.value)}
                className="w-full min-h-[38px] px-2.5 py-1.5 text-[11px] mis-input"
                placeholder="Plant Head Name"
                required
              />
            </div>

            {outcome === 'MISMATCH_PENALTY' && (
              <>
                <div>
                  <label className="block text-[9.5px] font-extrabold uppercase mb-1" style={{ color: 'var(--text-muted)' }}>
                    Mis-Scored 5S Area
                  </label>
                  <select
                    value={categoryFlagged}
                    onChange={(e) => setCategoryFlagged(e.target.value as FiveSCategory)}
                    className="w-full min-h-[38px] px-2.5 py-1.5 text-[11px] mis-input"
                  >
                    <option value="CRITICAL_GATE">Critical Zero-Tolerance Gate</option>
                    {FIVE_S_CHECKLIST.map((item) => (
                      <option key={item.category} value={item.category}>
                        {getCategoryLabel(item.category)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[9.5px] font-extrabold uppercase mb-1" style={{ color: 'var(--text-muted)' }}>
                    Assign Immediate CAPA Owner
                  </label>
                  <select
                    value={assignedOwner}
                    onChange={(e) => setAssignedOwner(e.target.value)}
                    className="w-full min-h-[38px] px-2.5 py-1.5 text-[11px] mis-input"
                  >
                    {zone.owners.map((owner) => (
                      <option key={owner} value={owner}>
                        {owner}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}
          </div>

          <div>
            <label className="block text-[9.5px] font-extrabold uppercase mb-1" style={{ color: 'var(--text-muted)' }}>
              Gemba Floor Observation Notes (Mandatory)
            </label>
            <textarea
              rows={2}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="w-full px-2.5 py-2 text-[11px] mis-input"
              placeholder={
                outcome === 'MISMATCH_PENALTY'
                  ? 'Example: Supervisor marked Shine 5/5, but coolant tray and rear corner behind Line 2 had oil buildup.'
                  : 'Example: Walked all 4 lines, floor condition matches submitted Shift A audit.'
              }
              required
            />
          </div>
        </div>

        {/* Footer */}
        <div
          className="px-4 py-2.5 border-t flex flex-wrap items-center justify-between gap-2"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}
        >
          <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
            {!counterPhoto
              ? 'Capture live counter-photo to enable override submission.'
              : remarks.trim().length < 5
                ? 'Enter brief Gemba observation notes.'
                : 'Ready to commit Gemba spot-check.'}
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
              disabled={!canSubmit}
              className="min-h-[40px] px-4 py-1.5 rounded text-[11px] font-extrabold text-white cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              style={{
                background:
                  outcome === 'MISMATCH_PENALTY'
                    ? 'linear-gradient(135deg, #991b1b, #ef4444)'
                    : 'linear-gradient(135deg, #065f46, #059669)',
              }}
            >
              {outcome === 'MISMATCH_PENALTY'
                ? 'Deduct 20 Pts & Log Mismatch'
                : 'Confirm Floor Verified'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
