import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, FileText, FileUp, Loader2, Upload, X } from 'lucide-react';
import { Dialog } from '../common/Dialog';
import { ingestDataset } from '../../api/client';
import type { IngestResponse } from '../../types';
import './import.css';

const examples = {
  json: '[{"id":"sample-1","full_name":"Iri Valewisp","job_title":"Data Engineer","job_company_name":"Glintfern Labs","location_country":"Lunavia","skills":["Python","SQL"]}]',
  jsonl:
    '{"id":"sample-4","full_name":"Pella Solwyn","job_title":"Developer"}\n{"id":"sample-5","full_name":"Mira Indrel","skills":["SQL"]}',
  csv: 'id,full_name,job_title,job_company_name,location_country\nsample-2,Neri Orbwyn,QA Engineer,Flintkoi Studio,Lunavia',
  txt: 'id,full_name,job_title,job_company_name,location_country\nsample-3,Avi Mistmere,Product Designer,Ternquill Systems,Orivelle',
};
const formats = Object.keys(examples) as Array<keyof typeof examples>;
const maxSize = 15 * 1024 * 1024;

function fileError(file: File) {
  if (!/\.(jsonl?|csv|txt)$/i.test(file.name))
    return 'Unsupported file format. Choose JSON, JSONL, CSV or TXT.';
  if (!file.size) return 'This file is empty. Choose another file.';
  if (file.size > maxSize) return 'The file exceeds 15 MiB. Split it into smaller files.';
  return null;
}

function pasteFile(source: string, format: string) {
  const text = source.trim();
  const ext =
    format !== 'auto'
      ? format
      : /^\{[^\n]*\}\s*\n\s*\{/.test(text)
        ? 'jsonl'
        : /^[\[{]/.test(text)
          ? 'json'
          : 'csv';
  return new File([text], 'pasted_records.' + ext, { type: 'text/plain' });
}

function ImportSummary({ result }: { result: IngestResponse }) {
  const { sqlite, elasticsearch } = result.indexed;
  return (
    <div className="import-summary" role="status">
      <CheckCircle2 size={32} aria-hidden="true" />
      <h3>Import complete</h3>
      <p>
        {result.filename} · {result.detectedFormat.toUpperCase()} · {result.durationMs} ms
      </p>
      <dl>
        {[
          ['Records read', result.recordsParsed],
          ['Normalized', result.recordsSanitized],
          ['Indexed in SQLite', sqlite.success],
          ...(elasticsearch.success || elasticsearch.failed
            ? [['Indexed in Elasticsearch', elasticsearch.success]]
            : []),
        ].map(([key, value]) => (
          <div key={key}>
            <dt>{key}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {Boolean(sqlite.failed || elasticsearch.failed) && (
        <p className="import-error">Some records could not be indexed. Review the counts before retrying.</p>
      )}
    </div>
  );
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (result: IngestResponse) => void;
}

export function DataImportModal({ isOpen, onClose, onSuccess }: Props) {
  const [paste, setPaste] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState('');
  const [format, setFormat] = useState('auto');
  const [dragging, setDragging] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<IngestResponse | null>(null);
  const alert = useRef<HTMLParagraphElement>(null);
  const done = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (error) alert.current?.focus();
  }, [error]);
  useEffect(() => {
    if (result) done.current?.focus();
  }, [result]);
  if (!isOpen) return null;

  function choose(next: File | undefined) {
    if (!next || pending) return;
    const problem = fileError(next);
    setFile(problem ? null : next);
    setError(problem);
  }
  function reset() {
    setResult(null);
    setFormat('auto');
    setFile(null);
    setText('');
    setPaste(false);
    setError(null);
  }
  async function submit() {
    const input = paste ? pasteFile(text, format) : file;
    if (!input || pending) return;
    const issue = fileError(input);
    if (issue) {
      setError(issue);
      return;
    }
    setError(null);
    setPending(true);
    try {
      const report = await ingestDataset(input, format, input.name, AbortSignal.timeout(30000));
      setResult(report);
      onSuccess(report);
    } catch (err) {
      setError(
        err instanceof Error && err.name === 'Error'
          ? err.message
          : 'The import could not be confirmed. Check the dataset before trying again.',
      );
    } finally {
      setPending(false);
    }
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
                  {mode ? <FileText size={17} /> : <FileUp size={17} />}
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
                  Examples{' '}
                  {formats.map((kind) => (
                    <button
                      type="button"
                      className="btn-ghost"
                      key={kind}
                      onClick={() => {
                        setText(examples[kind]);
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
                <Upload size={24} aria-hidden="true" />
                <strong>{file ? file.name : 'Choose a file or drop it here'}</strong>
                <span>
                  {file
                    ? Math.ceil(file.size / 1024) + ' KiB · Choose another file'
                    : 'JSON, JSONL, CSV or TXT'}
                </span>
              </label>
            )}
            <label className="format-row">
              Dataset format
              <select
                aria-label="Dataset format"
                name="format"
                value={format}
                onChange={(e) => {
                  setFormat(e.target.value);
                  setError(null);
                }}
              >
                <option value="auto">Detect automatically</option>
                {formats.map((kind) => (
                  <option key={kind} value={kind}>
                    {kind.toUpperCase()}
                  </option>
                ))}
              </select>
            </label>
            {error && (
              <p ref={alert} tabIndex={-1} role="alert" className="import-error">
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
            onClick={result ? reset : onClose}
          >
            {result ? 'Import another file' : 'Cancel'}
          </button>
          {result ? (
            <button ref={done} type="button" className="btn-primary" onClick={onClose}>
              View candidates
            </button>
          ) : (
            <button
              type="button"
              className="btn-primary"
              disabled={pending || (paste ? !text.trim() : !file)}
              onClick={submit}
            >
              {pending ? (
                <>
                  <Loader2 className="spinner" size={16} /> Importing…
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
