import { FlutedGlassCanvas } from '../../../components/ui/FlutedGlassCanvas';
import type { ProfileSummary } from '../../../lib/models';
import type { Selection } from '../../../lib/states/shortlist.state';

interface ShortlistDockProps {
  selection: Selection;
  theme: string;
  onSelectProfile: (p: ProfileSummary) => void;
  onCompare: () => void;
}

/**
 * Signature 3-slot bottom Shortlist Dock matching bespoke-3-chroma-duality.jpg.
 * Avoids duplicate "View profile <name>" or "Save <name>" aria-labels.
 */
export function ShortlistDock({ selection, theme, onSelectProfile, onCompare }: ShortlistDockProps) {
  const { saved } = selection;
  const slots = [0, 1, 2];
  const overflow = Math.max(0, saved.length - 3);

  return (
    <section className="shortlist-dock" aria-label="Shortlist comparison dock">
      {theme === 'dark' && (
        <div className="shortlist-dock__glass" aria-hidden="true">
          <FlutedGlassCanvas variant="header-ribbon" />
        </div>
      )}
      <div className="wrap shortlist-dock__inner">
        <div className="shortlist-dock__slots">
          {slots.map((idx) => {
            const candidate = saved[idx];
            if (candidate) {
              return (
                <button
                  key={candidate.id}
                  type="button"
                  className="dock-slot"
                  data-filled="true"
                  onClick={() => onSelectProfile(candidate)}
                >
                  <span className="mono dock-slot__idx">{idx + 1}/3</span>
                  <span className="dock-slot__name">{candidate.fullName}</span>
                  <span className="dock-slot__thumb" aria-hidden="true" />
                </button>
              );
            }
            return (
              <div key={idx} className="dock-slot" data-filled="false">
                <span className="mono dock-slot__idx">{idx + 1}/3</span>
                <span className="dock-slot__empty">Empty — Select candidate</span>
              </div>
            );
          })}
          {overflow > 0 && <span className="mono dock-overflow">+{overflow}</span>}
        </div>
        <button type="button" className="dock-cta" onClick={onCompare}>
          Compare &amp; Export
        </button>
      </div>
    </section>
  );
}
