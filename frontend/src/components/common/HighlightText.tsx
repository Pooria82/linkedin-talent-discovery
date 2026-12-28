import type React from 'react';

interface HighlightTextProps {
  text?: string | null;
  highlight?: string | null;
  className?: string;
}

export const HighlightText: React.FC<HighlightTextProps> = ({ text, highlight, className = '' }) => {
  if (!text) return null;

  // Render only React text nodes and marks. Never interpret returned HTML.
  const tokens = (highlight || '')
    .trim()
    .split(/\s+/)
    .filter((t) => t.length > 1)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const marked = text.includes('<mark>') && text.includes('</mark>');
  if (!marked && !tokens.length) return <span className={className}>{text}</span>;
  const pattern = marked ? /(<mark>.*?<\/mark>)/gis : new RegExp('(' + tokens.join('|') + ')', 'gi');
  let offset = 0;
  return (
    <span className={className}>
      {text.split(pattern).map((part, i) => {
        offset += part.length;
        return i % 2 ? (
          <mark key={offset} className="highlight">
            {marked ? part.slice(6, -7) : part}
          </mark>
        ) : (
          part
        );
      })}
    </span>
  );
};
