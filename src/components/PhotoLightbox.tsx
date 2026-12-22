import React from 'react';
import { X, ShieldCheck } from 'lucide-react';

interface PhotoLightboxProps {
  src: string;
  title: string;
  subtitle?: string;
  onClose: () => void;
}

export const PhotoLightbox: React.FC<PhotoLightboxProps> = ({ src, title, subtitle, onClose }) => {
  return (
    <div
      className="fixed inset-0 z-50 mis-modal-backdrop flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="mis-modal w-full max-w-4xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mis-panel-header px-3.5 py-2.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11.5px] font-extrabold truncate">
              <ShieldCheck className="w-4 h-4 shrink-0" style={{ color: 'var(--cyan)' }} />
              <span className="truncate">{title}</span>
            </div>
            {subtitle && (
              <div className="text-[10px] truncate" style={{ color: 'var(--text-muted)' }}>
                {subtitle}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded border cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border)',
              color: 'var(--text-main)',
            }}
            aria-label="Close image preview"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 overflow-auto flex items-center justify-center bg-black/50">
          <img
            src={src}
            alt={title}
            referrerPolicy="no-referrer"
            className="max-h-[75vh] w-auto max-w-full object-contain rounded border"
            style={{ borderColor: 'var(--border)' }}
          />
        </div>
      </div>
    </div>
  );
};
