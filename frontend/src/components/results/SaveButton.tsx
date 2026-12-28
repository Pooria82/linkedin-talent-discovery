import { Bookmark } from 'lucide-react';
import type { ProfileSummary } from '../../types';
export interface Selection {
  saved: ProfileSummary[];
  toggle: (profile: ProfileSummary) => void;
}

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
      <Bookmark key={String(saved)} size={16} fill={saved ? 'currentColor' : 'none'} />
      <span>{saved ? 'Saved' : 'Save'}</span>
    </button>
  );
}
