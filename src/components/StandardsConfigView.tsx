import React, { useState } from 'react';
import { Eye, RotateCcw, Save, ShieldCheck } from 'lucide-react';
import { CustomChecklistPrompts, FiveSCategory, ZoneId } from '../types/audit';
import { createDefaultCustomPrompts, FIVE_S_CHECKLIST, PRODUCTION_ZONES } from '../data/zones';

interface StandardsConfigViewProps {
  customPrompts: CustomChecklistPrompts;
  onSavePrompts: (updated: CustomChecklistPrompts) => void;
  onInspectPhoto: (src: string, title: string, subtitle?: string) => void;
}

export const StandardsConfigView: React.FC<StandardsConfigViewProps> = ({
  customPrompts,
  onSavePrompts,
  onInspectPhoto,
}) => {
  const [selectedZone, setSelectedZone] = useState<ZoneId>('MF1');
  const [draft, setDraft] = useState<CustomChecklistPrompts>(customPrompts);
  const [savedFlag, setSavedFlag] = useState(false);

  const handlePromptChange = (category: Exclude<FiveSCategory, 'CRITICAL_GATE'>, value: string) => {
    setSavedFlag(false);
    setDraft((prev) => ({
      ...prev,
      [selectedZone]: {
        ...prev[selectedZone],
        [category]: value,
      },
    }));
  };

  const handleSave = () => {
    onSavePrompts(draft);
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 2500);
  };

  const handleResetZone = () => {
    const defaults = createDefaultCustomPrompts();
    const updated = { ...draft, [selectedZone]: defaults[selectedZone] };
    setDraft(updated);
    onSavePrompts(updated);
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 2500);
  };

  return (
    <div className="space-y-3 pb-16 sm:pb-4">
      {/* ALL 4 GOLDEN STANDARD GALLERY CARDS */}
      <section className="mis-panel overflow-hidden">
        <div className="mis-panel-header px-3 py-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" style={{ color: 'var(--cyan)' }} />
            <span className="text-[11px] font-extrabold uppercase">
              Mandatory "Golden Standard" Reference Visuals (All 4 Production Zones)
            </span>
          </div>
          <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
            Displayed side-by-side during every live shop-floor audit
          </span>
        </div>

        <div className="p-2.5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2.5">
          {PRODUCTION_ZONES.map((zone) => (
            <div
              key={zone.id}
              className="rounded-md border overflow-hidden flex flex-col"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}
            >
              <div
                className="aspect-[4/3] w-full bg-black relative cursor-pointer"
                onClick={() =>
                  onInspectPhoto(zone.goldenStandardPhoto, `${zone.name} — Golden Standard`, zone.goldenStandardCaption)
                }
              >
                <img
                  src={zone.goldenStandardPhoto}
                  alt={zone.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div
                  className="absolute bottom-0 inset-x-0 px-2.5 py-1.5 flex items-center justify-between text-white text-[10px] font-extrabold"
                  style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.85), transparent)' }}
                >
                  <span>{zone.shortName} STANDARD</span>
                  <Eye className="w-3.5 h-3.5" />
                </div>
              </div>
              <div className="p-2.5 space-y-1.5 flex-1">
                <div className="text-[11.5px] font-extrabold">{zone.name}</div>
                <div className="text-[10px]" style={{ color: 'var(--cyan)' }}>
                  {zone.lines}
                </div>
                <div className="space-y-1 pt-1">
                  {zone.goldenStandardCues.map((cue, idx) => (
                    <div key={idx} className="text-[10px] flex items-start gap-1.5" style={{ color: 'var(--text-muted)' }}>
                      <span style={{ color: 'var(--green)' }} className="font-bold">✓</span>
                      <span>{cue}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CONFIGURABLE ZONE CHECKPOINTS */}
      <section className="mis-panel overflow-hidden">
        <div className="mis-panel-header px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-extrabold uppercase">
            Configure Zone-Specific 5S Audit Checkpoints
          </span>
          <div className="flex items-center gap-1 flex-wrap">
            {PRODUCTION_ZONES.map((z) => (
              <button
                key={z.id}
                type="button"
                onClick={() => setSelectedZone(z.id)}
                className="min-h-[30px] px-2.5 py-1 rounded text-[10px] font-extrabold cursor-pointer"
                style={{
                  backgroundColor: selectedZone === z.id ? 'var(--blue)' : 'var(--bg-input)',
                  color: selectedZone === z.id ? '#ffffff' : 'var(--text-muted)',
                  border: `1px solid ${selectedZone === z.id ? 'var(--blue)' : 'var(--border)'}`,
                }}
              >
                {z.shortName}
              </button>
            ))}
          </div>
        </div>

        <div className="p-3 space-y-2.5">
          {FIVE_S_CHECKLIST.map((item) => (
            <div key={item.category}>
              <label className="block text-[10px] font-extrabold uppercase mb-1" style={{ color: 'var(--text-muted)' }}>
                {item.number}. {item.title} ({item.japanese}) — {selectedZone} Checkpoint Criteria
              </label>
              <textarea
                rows={2}
                value={draft[selectedZone][item.category]}
                onChange={(e) => handlePromptChange(item.category, e.target.value)}
                className="w-full px-2.5 py-1.5 text-[11px] mis-input"
              />
            </div>
          ))}

          <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t" style={{ borderColor: 'var(--border)' }}>
            <button
              type="button"
              onClick={handleResetZone}
              className="min-h-[38px] px-3 py-1.5 rounded text-[10.5px] font-bold border inline-flex items-center gap-1.5 cursor-pointer"
              style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-muted)' }}
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset {selectedZone} to Plant Default
            </button>

            <div className="flex items-center gap-2">
              {savedFlag && (
                <span className="text-[10.5px] font-extrabold" style={{ color: 'var(--green)' }}>
                  ✓ Saved to Local Configuration
                </span>
              )}
              <button
                type="button"
                onClick={handleSave}
                className="min-h-[38px] px-4 py-1.5 rounded text-[11px] font-extrabold grad-green inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" /> Save {selectedZone} Checkpoints
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
