import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, Link2, X } from 'lucide-react';
interface Notice {
  message: string;
  action?: { name: string; run: () => void };
  link?: string;
  group?: string;
}
interface Item extends Notice {
  id: number;
  host: Element;
}
type Notify = (notice: Notice) => void;
const Alerts = createContext<Notify>(() => {});
export const useToast = () => useContext(Alerts);

function Toast({ item, dismiss }: { item: Item; dismiss: (id: number) => void }) {
  const [hover, setHover] = useState(false);
  const [focused, setFocused] = useState(false);
  const { id, message, action, link } = item;
  useEffect(() => {
    if (hover || focused || link) return;
    const timer = setTimeout(() => dismiss(id), action ? 6500 : 3500);
    return () => clearTimeout(timer);
  }, [hover, focused, link, action, id, dismiss]);
  return (
    <fieldset
      aria-label="Notification"
      className="toast"
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      {!link && <Check size={17} aria-hidden="true" />}
      <div>
        {message}
        {link && (
          <input
            readOnly
            aria-label="Link to copy"
            value={link}
            onFocus={(e) => e.target.select()}
            onClick={(e) => e.currentTarget.select()}
          />
        )}
      </div>
      {action && (
        <button
          type="button"
          className="toast-action"
          onClick={() => {
            dismiss(id);
            action.run();
          }}
        >
          {action.name}
        </button>
      )}
      <button type="button" aria-label="Dismiss notification" onClick={() => dismiss(id)}>
        <X size={16} />
      </button>
    </fieldset>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const counter = useRef(0);
  const [items, setItems] = useState<Item[]>([]);
  const dismiss = useCallback((id: number) => setItems((list) => list.filter((item) => item.id !== id)), []);
  const notify = useCallback<Notify>((notice) => {
    // Native modal dialogs make the rest of the document inert, including live regions.
    const dialogs = document.querySelectorAll('dialog[open]');
    const host = dialogs[dialogs.length - 1] ?? document.body;
    const next = { ...notice, host, id: ++counter.current };
    setItems((list) => [
      ...list
        .filter((item) => item.host === host && (!notice.group || notice.group !== item.group))
        .slice(-2),
      next,
    ]);
  }, []);
  return (
    <Alerts.Provider value={notify}>
      {children}
      {createPortal(
        <div className="notices" aria-live="polite" aria-relevant="additions">
          {items.map((item) => (
            <Toast key={item.id} item={item} dismiss={dismiss} />
          ))}
        </div>,
        items[0]?.host ?? document.body,
      )}
    </Alerts.Provider>
  );
}

export function CopyLink({
  url,
  profile = false,
  disabled = false,
}: {
  url: string;
  profile?: boolean;
  disabled?: boolean;
}) {
  const notify = useToast();
  const label = profile ? 'Copy profile link' : 'Share search';
  async function copy() {
    const link = new URL(url, location.origin).href;
    try {
      await navigator.clipboard.writeText(link);
      notify({ message: profile ? 'Profile link copied' : 'Search link copied', group: 'copy' });
    } catch {
      notify({ message: 'Select and copy this link', link, group: 'copy' });
    }
  }
  return (
    <button
      className="btn-secondary copy-link"
      type="button"
      onClick={copy}
      disabled={disabled}
      aria-label={label}
      title={label}
    >
      <Link2 size={17} />
      <span>{profile ? label : 'Share'}</span>
    </button>
  );
}
