import { X } from 'lucide-react';
import { Dialog } from './Dialog';
export function Shortcuts({ close }: { close: () => void }) {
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
                <kbd>{key}</kbd>
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </Dialog>
  );
}
