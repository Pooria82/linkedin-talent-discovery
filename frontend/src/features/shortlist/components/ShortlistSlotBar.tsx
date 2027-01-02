import type { Selection } from '../../../lib/states/shortlist.state';

export function ShortlistSlotBar({
  selection,
  onOpenShortlist,
}: {
  selection: Selection;
  onOpenShortlist: () => void;
}) {
  const slots = [0, 1, 2];
  return (
    <div className="slot-bar">
      <div className="slot-bar__head">
        <span>Shortlist slots</span>
        <strong>{selection.saved.length} saved</strong>
      </div>
      <div className="slot-bar__grid">
        {slots.map((idx) => {
          const item = selection.saved[idx];
          return (
            <div key={idx} className="slot-bar__cell" data-filled={Boolean(item)} title={item?.fullName}>
              {item ? item.fullName.split(' ')[0] : `Slot ${idx + 1}`}
            </div>
          );
        })}
      </div>
      {selection.saved.length > 0 && (
        <button type="button" className="btn-secondary" onClick={onOpenShortlist}>
          Compare {selection.saved.length}
        </button>
      )}
    </div>
  );
}
