import { X } from 'lucide-react';
import { Dialog } from '../../components/ui/Dialog';
import { Kbd } from '../../components/ui/Kbd';

export function ShortcutsDialog({ close }: { close: () => void }) {
  return (
    <Dialog label="Keyboard shortcuts" onClose={close}>
      <section className="dataset-info keys">
        <div className="row">
          <h2>Keyboard shortcuts</h2>
          <button className="btn-ghost" type="button" onClick={close} aria-label="Close shortcuts">
            <X size={20} />
          </button>
        </div>
        <dl>
          {[
            ['/', 'Focus search'],
            ['Esc', 'Close a dialog or suggestions'],
            ['← / →', 'Previous or next candidate'],
            ['S', 'Save or remove the open candidate'],
            ['T', 'Switch theme'],
            ['?', 'Show keyboard shortcuts'],
          ].map(([key, action]) => (
            <div key={key}>
              <dt>{action}</dt>
              <dd>
                <Kbd>{key}</Kbd>
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </Dialog>
  );
}
