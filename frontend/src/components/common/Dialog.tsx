import { type ReactNode, useLayoutEffect, useRef } from 'react';

export function Dialog({
  label,
  onClose,
  children,
  drawer = false,
}: {
  label: string;
  onClose: () => void;
  children: ReactNode;
  drawer?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const opener = document.activeElement;
    el.showModal();
    return () => {
      el.close();
      // A removed shortlist entry cannot receive native focus restoration.
      if (!opener?.isConnected)
        document.querySelector<HTMLElement>('dialog[open] button:not(:disabled)')?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      className={drawer ? 'drawer' : 'review'}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {children}
    </dialog>
  );
}
