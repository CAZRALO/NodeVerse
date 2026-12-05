import React from 'react';

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|https?:\/\/[^\s)]+)/g);
  return tokens.map((part, idx) => {
    if (!part) return null;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-100">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic text-slate-200">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-emerald-300"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('http://') || part.startsWith('https://')) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sky-400 underline decoration-sky-400/50 underline-offset-2 hover:text-sky-300"
        >
          {part}
        </a>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function BasicMarkdown({ content }: { content?: string }): React.ReactElement {
  if (!content || !content.trim()) {
    return (
      <p className="text-xs italic text-slate-500">
        Chưa có ghi chú. Chuyển sang tab Sửa để nhập Markdown cơ bản.
      </p>
    );
  }

  const lines = content.split(/\r?\n/);
  const elements: React.ReactNode[] = [];
  let listItems: React.ReactNode[] = [];

  const flushList = (keyPrefix: number) => {
    if (listItems.length > 0) {
      elements.push(
        <ul key={`ul-${keyPrefix}`} className="my-1.5 list-disc space-y-1 pl-4 text-xs text-slate-300">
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
        <h4 key={`h3-${idx}`} className="mt-2 text-xs font-semibold text-sky-300">
          {renderInlineMarkdown(line.slice(4))}
        </h4>,
      );
      return;
    }
    if (line.startsWith('## ')) {
      elements.push(
        <h3 key={`h2-${idx}`} className="mt-2 text-sm font-semibold text-slate-100">
          {renderInlineMarkdown(line.slice(3))}
        </h3>,
      );
      return;
    }
    if (line.startsWith('# ')) {
      elements.push(
        <h2 key={`h1-${idx}`} className="mt-1 text-sm font-bold text-emerald-300">
          {renderInlineMarkdown(line.slice(2))}
        </h2>,
      );
      return;
    }

    elements.push(
      <p key={`p-${idx}`} className="text-xs leading-relaxed text-slate-300">
        {renderInlineMarkdown(line)}
      </p>,
    );
  });

  flushList(lines.length);

  return <div className="space-y-1 break-words">{elements}</div>;
}
