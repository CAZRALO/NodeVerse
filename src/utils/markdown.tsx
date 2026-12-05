import React from 'react';

interface InlineOptions {
  onWikilinkClick?: (title: string) => void;
}

function renderInlineMarkdown(text: string, opts: InlineOptions = {}): React.ReactNode[] {
  const tokenRe =
    /(!\[[^\]]*\]\(https?:\/\/[^\s)]+\)|\[[^\]]+\]\(https?:\/\/[^\s)]+\)|\[\[[^\]]+\]\]|\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|https?:\/\/[^\s)]+)/g;
  const tokens = text.split(tokenRe);

  return tokens.map((part, idx) => {
    if (!part) return null;

    // Safe image ![alt](https://...)
    const imgMatch = part.match(/^!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)$/);
    if (imgMatch) {
      return (
        <img
          key={idx}
          src={imgMatch[2]}
          alt={imgMatch[1] || 'image'}
          loading="lazy"
          className="my-1.5 max-h-40 w-full rounded-xl border border-[var(--nv-border)] object-cover"
        />
      );
    }

    // Markdown link [label](https://...)
    const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={idx}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[var(--nv-accent)] underline underline-offset-2 opacity-90 hover:opacity-100"
        >
          {linkMatch[1]}
        </a>
      );
    }

    // Wikilink [[Node Title]]
    if (part.startsWith('[[') && part.endsWith(']]') && part.length > 4) {
      const targetTitle = part.slice(2, -2).trim();
      return (
        <button
          key={idx}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            opts.onWikilinkClick?.(targetTitle);
          }}
          className="mx-0.5 inline-flex items-center rounded-md border border-sky-500/35 bg-sky-500/12 px-1.5 py-0.5 text-[11px] font-medium text-[var(--nv-accent)] transition hover:bg-sky-500/25"
        >
          [[{targetTitle}]]
        </button>
      );
    }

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
  onWikilinkClick,
  onToggleCheckbox,
}: {
  content?: string;
  emptyLabel?: string;
  onWikilinkClick?: (title: string) => void;
  onToggleCheckbox?: (lineIndex: number) => void;
}): React.ReactElement {
  if (!content || !content.trim()) {
    return <p className="text-xs italic text-[var(--nv-text-subtle)]">{emptyLabel}</p>;
  }

  const lines = content.split(/\r?\n/);
  const elements: React.ReactNode[] = [];
  let listItems: React.ReactNode[] = [];
  let inCodeBlock = false;
  let codeLines: string[] = [];
  let codeStartIdx = 0;

  const inlineOpts: InlineOptions = { onWikilinkClick };

  const flushList = (keyPrefix: number) => {
    if (listItems.length > 0) {
      elements.push(
        <ul
          key={`ul-${keyPrefix}`}
          className="my-1.5 list-disc space-y-1 pl-4 text-xs text-[var(--nv-text-muted)]"
        >
          {listItems}
        </ul>,
      );
      listItems = [];
    }
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trimEnd();

    if (line.trim().startsWith('```')) {
      flushList(idx);
      if (!inCodeBlock) {
        inCodeBlock = true;
        codeLines = [];
        codeStartIdx = idx;
      } else {
        inCodeBlock = false;
        elements.push(
          <pre
            key={`code-${codeStartIdx}`}
            className="nexus-scroll my-1.5 overflow-x-auto rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] p-2.5 font-mono text-[11px] leading-relaxed text-[var(--nv-emerald)]"
          >
            <code>{codeLines.join('\n')}</code>
          </pre>,
        );
        codeLines = [];
      }
      return;
    }

    if (inCodeBlock) {
      codeLines.push(rawLine);
      return;
    }

    const checkMatch = line.match(/^\s*[-*]\s+\[([ xX])\]\s+(.*)$/);
    if (checkMatch) {
      flushList(idx);
      const checked = checkMatch[1].toLowerCase() === 'x';
      elements.push(
        <label
          key={`chk-${idx}`}
          className="flex cursor-pointer items-start gap-2 rounded-lg px-1 py-0.5 text-xs text-[var(--nv-text-muted)] hover:bg-[var(--nv-hover)]"
        >
          <input
            type="checkbox"
            checked={checked}
            onChange={() => onToggleCheckbox?.(idx)}
            disabled={!onToggleCheckbox}
            className="mt-0.5 h-3.5 w-3.5 rounded accent-emerald-500"
          />
          <span className={checked ? 'line-through opacity-60' : ''}>
            {renderInlineMarkdown(checkMatch[2], inlineOpts)}
          </span>
        </label>,
      );
      return;
    }

    const bulletMatch = line.match(/^\s*[-*]\s+(.*)$/);
    if (bulletMatch) {
      listItems.push(
        <li key={`li-${idx}`}>{renderInlineMarkdown(bulletMatch[1], inlineOpts)}</li>,
      );
      return;
    }

    flushList(idx);

    if (!line.trim()) {
      elements.push(<div key={`sp-${idx}`} className="h-1.5" />);
      return;
    }

    if (line.startsWith('> ')) {
      elements.push(
        <blockquote
          key={`bq-${idx}`}
          className="border-l-2 border-[var(--nv-accent)] pl-2.5 text-xs italic text-[var(--nv-text-muted)]"
        >
          {renderInlineMarkdown(line.slice(2), inlineOpts)}
        </blockquote>,
      );
      return;
    }

    if (line.startsWith('### ')) {
      elements.push(
        <h4 key={`h3-${idx}`} className="mt-2 text-xs font-semibold text-[var(--nv-accent)]">
          {renderInlineMarkdown(line.slice(4), inlineOpts)}
        </h4>,
      );
      return;
    }
    if (line.startsWith('## ')) {
      elements.push(
        <h3 key={`h2-${idx}`} className="mt-2 text-sm font-semibold text-[var(--nv-text)]">
          {renderInlineMarkdown(line.slice(3), inlineOpts)}
        </h3>,
      );
      return;
    }
    if (line.startsWith('# ')) {
      elements.push(
        <h2 key={`h1-${idx}`} className="mt-1 text-sm font-bold text-[var(--nv-emerald)]">
          {renderInlineMarkdown(line.slice(2), inlineOpts)}
        </h2>,
      );
      return;
    }

    elements.push(
      <p key={`p-${idx}`} className="text-xs leading-relaxed text-[var(--nv-text-muted)]">
        {renderInlineMarkdown(line, inlineOpts)}
      </p>,
    );
  });

  flushList(lines.length);
  if (inCodeBlock && codeLines.length > 0) {
    elements.push(
      <pre
        key={`code-${codeStartIdx}`}
        className="nexus-scroll my-1.5 overflow-x-auto rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] p-2.5 font-mono text-[11px] leading-relaxed text-[var(--nv-emerald)]"
      >
        <code>{codeLines.join('\n')}</code>
      </pre>,
    );
  }

  return <div className="space-y-1 break-words">{elements}</div>;
}
