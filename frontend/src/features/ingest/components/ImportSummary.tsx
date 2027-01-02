import { CheckCircle2 } from 'lucide-react';
import type { IngestResponse } from '../../../lib/models';

export function ImportSummary({ result }: { result: IngestResponse }) {
  const { sqlite, elasticsearch } = result.indexed;
  return (
    <div className="import-summary" role="status">
      <CheckCircle2 size={30} aria-hidden="true" />
      <h3>Import complete</h3>
      <div className="import-meta">
        <span>{result.filename}</span>
        <span>{result.detectedFormat.toUpperCase()}</span>
        <span>{result.durationMs} ms</span>
      </div>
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
