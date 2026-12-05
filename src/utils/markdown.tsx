import React from 'react';

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|https?:\/\/[^\s)]+)/g);
  return tokens.map((part, idx) => {
    if (!part) return null;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[var(--nv-text)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic text-[var(--nv-text)]">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded border border-[var(--nv-border)] bg-[var(--nv-surface)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--nv-emerald)]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('http://') || part.startsWith('https://')) {
      const trailingMatch = part.match(/^(https?:\/\/[^\s)]+?)([.,;!?]+)$/);
      const href = trailingMatch ? trailingMatch[1] : part;
      const trailing = trailingMatch ? trailingMatch[2] : '';
      return (
        <React.Fragment key={idx}>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[var(--nv-accent)] underline underline-offset-2 opacity-90 hover:opacity-100"
          >
            {href}
          </a>
          {trailing}
        </React.Fragment>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function BasicMarkdown({
  content,
  emptyLabel = 'No notes yet.',
}: {
  content?: string;
  emptyLabel?: string;
}): React.ReactElement {
  if (!content || !content.trim()) {
    return <p className="text-xs italic text-[var(--nv-text-subtle)]">{emptyLabel}</p>;
  }

  const lines = content.split(/\r?\n/);
  const elements: React.ReactNode[] = [];
  let listItems: React.ReactNode[] = [];

  const flushList = (keyPrefix: number) => {
    if (listItems.length > 0) {
      elements.push(
        <ul key={`ul-${keyPrefix}`} className="my-1.5 list-disc space-y-1 pl-4 text-xs text-[var(--nv-text-muted)]">
          {listItems}
        </ul>,
      );
      listItems = [];
    }
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trimEnd();
    const bulletMatch = line.match(/^\s*[-*]\s+(.*)$/);

    if (bulletMatch) {
      listItems.push(<li key={`li-${idx}`}>{renderInlineMarkdown(bulletMatch[1])}</li>);
      return;
    }

    flushList(idx);

    if (!line.trim()) {
      elements.push(<div key={`sp-${idx}`} className="h-1.5" />);
      return;
    }
    if (line.startsWith('### ')) {
      elements.push(
        <h4 key={`h3-${idx}`} className="mt-2 text-xs font-semibold text-[var(--nv-accent)]">
          {renderInlineMarkdown(line.slice(4))}
        </h4>,
      );
      return;
    }
    if (line.startsWith('## ')) {
      elements.push(
        <h3 key={`h2-${idx}`} className="mt-2 text-sm font-semibold text-[var(--nv-text)]">
          {renderInlineMarkdown(line.slice(3))}
        </h3>,
      );
      return;
    }
    if (line.startsWith('# ')) {
      elements.push(
        <h2 key={`h1-${idx}`} className="mt-1 text-sm font-bold text-[var(--nv-emerald)]">
          {renderInlineMarkdown(line.slice(2))}
        </h2>,
      );
      return;
    }

    elements.push(
      <p key={`p-${idx}`} className="text-xs leading-relaxed text-[var(--nv-text-muted)]">
        {renderInlineMarkdown(line)}
      </p>,
    );
  });

  flushList(lines.length);

  return <div className="space-y-1 break-words">{elements}</div>;
}
