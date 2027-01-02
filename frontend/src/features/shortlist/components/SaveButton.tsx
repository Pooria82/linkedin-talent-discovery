import { Bookmark } from 'lucide-react';
import type { ProfileSummary } from '../../../lib/models';
import type { Selection } from '../../../lib/states/shortlist.state';

export type { Selection };

export function SaveButton({ profile, selection }: { profile: ProfileSummary; selection: Selection }) {
  const saved = selection.saved.some((p) => p.id === profile.id);
  return (
    <button
      type="button"
      className="btn-ghost save"
      aria-label={(saved ? 'Saved ' : 'Save ') + profile.fullName}
      aria-pressed={saved}
      onClick={(e) => {
        e.stopPropagation();
        selection.toggle(profile);
      }}
    >
      <Bookmark key={String(saved)} size={15} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />
      <span>{saved ? 'Saved' : 'Save'}</span>
    </button>
  );
}
