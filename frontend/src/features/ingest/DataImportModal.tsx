import { useEffect, useRef, useState } from 'react';
import { FileText, FileUp, Loader2, Upload, X } from 'lucide-react';
import { Dialog } from '../../components/ui/Dialog';
import { Select } from '../../components/ui/Select';
import type { IngestResponse } from '../../lib/models';
import { useIngestMutation } from '../../lib/queries/ingest.query';
import {
  buildPasteFile,
  INGEST_EXAMPLES,
  INGEST_FORMATS,
  validateIngestFile,
} from '../../lib/validations/ingest.validation';
import { ImportSummary } from './components/ImportSummary';
import './ingest.css';

interface DataImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (result: IngestResponse) => void;
}

export function DataImportModal({ isOpen, onClose, onSuccess }: DataImportModalProps) {
  const [paste, setPaste] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState('');
  const [format, setFormat] = useState('auto');
  const [dragging, setDragging] = useState(false);
  const { pending, error, setError, result, submit, reset: resetMutation } = useIngestMutation(onSuccess);
  const alertRef = useRef<HTMLParagraphElement>(null);
  const doneRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (error) alertRef.current?.focus();
  }, [error]);
  useEffect(() => {
    if (result) doneRef.current?.focus();
  }, [result]);

  if (!isOpen) return null;

  function choose(next: File | undefined) {
    if (!next || pending) return;
    const problem = validateIngestFile(next);
    setFile(problem ? null : next);
    setError(problem);
  }

  function resetAll() {
    resetMutation();
    setFormat('auto');
    setFile(null);
    setText('');
    setPaste(false);
  }

  function handleSubmit() {
    const input = paste ? buildPasteFile(text, format) : file;
    void submit(input, format);
  }

  return (
    <Dialog
      label="Import candidate dataset"
      onClose={() => {
        if (!pending) onClose();
      }}
    >
      <div className="import-panel">
        <header>
          <h2>Import candidates</h2>
          <button
            type="button"
            className="btn-ghost"
            aria-label="Close import"
            disabled={pending}
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </header>
        {result ? (
          <ImportSummary result={result} />
        ) : (
          <fieldset disabled={pending}>
            <p>Local development only. Use synthetic data with up to 1,000 records and 15 MiB per import.</p>
            <div className="import-modes">
              {[false, true].map((mode) => (
                <button
                  type="button"
                  aria-pressed={paste === mode}
                  key={String(mode)}
                  onClick={() => {
                    setPaste(mode);
                    setFormat('auto');
                    setError(null);
                  }}
                >
                  {mode ? <FileText size={16} aria-hidden="true" /> : <FileUp size={16} aria-hidden="true" />}
                  {mode ? 'Paste records' : 'Upload file'}
                </button>
              ))}
            </div>
            {paste ? (
              <div className="paste">
                <label htmlFor="pasted">Candidate records</label>
                <textarea
                  id="pasted"
                  autoComplete="off"
                  name="records"
                  rows={6}
                  value={text}
                  placeholder="Paste an array, delimited rows or JSON lines…"
                  spellCheck={false}
                  onChange={(e) => {
                    setText(e.target.value);
                    setError(null);
                  }}
                />
                <div className="sample-row">
                  <span>Examples</span>
                  {INGEST_FORMATS.map((kind) => (
                    <button
                      type="button"
                      className="btn-ghost"
                      key={kind}
                      onClick={() => {
                        setText(INGEST_EXAMPLES[kind]);
                        setFormat(kind);
                        setError(null);
                      }}
                    >
                      {kind.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <label
                className="file-drop"
                data-dragging={dragging}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  choose(e.dataTransfer.files[0]);
                }}
              >
                <input
                  aria-label="Choose a dataset file"
                  type="file"
                  name="file"
                  accept=".json,.jsonl,.csv,.txt"
                  onChange={(e) => {
                    choose(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
                <Upload size={22} aria-hidden="true" />
                <strong>{file ? file.name : 'Choose a file or drop it here'}</strong>
                <span>
                  {file
                    ? `${Math.ceil(file.size / 1024)} KiB, choose another file`
                    : 'JSON, JSONL, CSV or TXT'}
                </span>
              </label>
            )}
            <div className="format-row">
              <span>Dataset format</span>
              <Select
                aria-label="Dataset format"
                name="format"
                value={format}
                onChange={(e) => {
                  setFormat(e.target.value);
                  setError(null);
                }}
              >
                <option value="auto">Detect automatically</option>
                {INGEST_FORMATS.map((kind) => (
                  <option key={kind} value={kind}>
                    {kind.toUpperCase()}
                  </option>
                ))}
              </Select>
            </div>
            {error && (
              <p ref={alertRef} tabIndex={-1} role="alert" className="import-error">
                {error}
              </p>
            )}
          </fieldset>
        )}
        <footer>
          <button
            type="button"
            className="btn-secondary"
            disabled={pending}
            onClick={result ? resetAll : onClose}
          >
            {result ? 'Import another file' : 'Cancel'}
          </button>
          {result ? (
            <button ref={doneRef} type="button" className="btn-primary" onClick={onClose}>
              View candidates
            </button>
          ) : (
            <button
              type="button"
              className="btn-primary"
              disabled={pending || (paste ? !text.trim() : !file)}
              onClick={handleSubmit}
            >
              {pending ? (
                <>
                  <Loader2 className="spinner" size={16} aria-hidden="true" /> Importing…
                </>
              ) : (
                'Import records'
              )}
            </button>
          )}
        </footer>
      </div>
    </Dialog>
  );
}
