import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  FileImage,
  FileText,
  FileUp,
  Image as ImageIcon,
  PlusSquare,
  Upload,
} from 'lucide-react';
import { useI18n } from '../../i18n/translations';
import { useGraphStore } from '../../store/useGraphStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import {
  buildExportJson,
  buildExportMarkdown,
  buildExportMermaid,
  downloadGraphJson,
  downloadGraphMarkdown,
  downloadGraphMermaid,
  downloadGraphPng,
  downloadGraphSvg,
  parseAndValidateGraphJson,
  parseMarkdownOutlineToGraph,
} from '../../utils/exportImport';
import { MAX_IMPORT_BYTES } from '../../utils/validation';
import { NativeModal } from './NativeModal';

export function ExportImportModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}): React.ReactElement {
  const t = useI18n();
  const locale = useSettingsStore((s) => s.locale);
  const resolvedTheme = useSettingsStore((s) => s.resolvedTheme);
  const isVi = locale === 'vi';

  const nodes = useGraphStore((s) => s.nodes);
  const edges = useGraphStore((s) => s.edges);
  const groups = useGraphStore((s) => s.groups);
  const boards = useGraphStore((s) => s.boards);
  const activeBoardId = useGraphStore((s) => s.activeBoardId);
  const importGraph = useGraphStore((s) => s.importGraph);

  const activeBoard = boards.find((b) => b.id === activeBoardId);

  const [importFormat, setImportFormat] = useState<'json' | 'markdown'>('json');
  const [textInput, setTextInput] = useState('');
  const [importMode, setImportMode] = useState<'new-board' | 'merge' | 'replace'>('new-board');
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [exportingPng, setExportingPng] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const markCopied = (key: string) => {
    setCopiedKey(key);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      markCopied(key);
    } catch {
      setError(t.exportModal.clipboardError);
    }
  };

  const handleDownloadPng = async () => {
    setError(null);
    setExportingPng(true);
    try {
      await downloadGraphPng(nodes, edges, groups, {
        theme: resolvedTheme,
        title: activeBoard?.name,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PNG export failed');
    } finally {
      setExportingPng(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      setError(t.exportModal.fileTooLarge);
      return;
    }
    const text = await file.text();
    if (file.name.endsWith('.md') || file.name.endsWith('.markdown') || file.name.endsWith('.txt')) {
      setImportFormat('markdown');
    } else if (file.name.endsWith('.json')) {
      setImportFormat('json');
    }
    setTextInput(text);
    setError(null);
  };

  const handleImport = async () => {
    setError(null);
    const parsed =
      importFormat === 'markdown'
        ? parseMarkdownOutlineToGraph(textInput, activeBoardId)
        : parseAndValidateGraphJson(textInput);

    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }

    await importGraph(
      parsed.payload,
      importMode,
      importMode === 'new-board' ? parsed.payload.nodes[0]?.title : undefined,
    );
    setTextInput('');
    onClose();
  };

  return (
    <NativeModal
      open={open}
      onClose={onClose}
      title={isVi ? 'Xuất & Nhập đa định dạng' : 'Multi-Format Export & Import'}
      maxWidthClass="nv-modal-lg"
    >
      <div className="space-y-4">
        {/* Export section */}
        <section className="rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)] p-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--nv-text)]">
            {t.exportModal.exportHeading}
          </h2>
          <p className="mt-1 text-xs text-[var(--nv-text-muted)]">
            {t.exportModal.exportDesc(nodes.length, edges.length, groups.length)}
          </p>

          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => downloadGraphJson(nodes, edges, groups)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-600"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              JSON
            </button>

            <button
              type="button"
              onClick={() => void handleDownloadPng()}
              disabled={exportingPng}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-500 px-3 py-2 text-xs font-semibold text-white transition hover:bg-sky-600 disabled:opacity-50"
            >
              <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
              {exportingPng ? 'PNG...' : 'PNG (2x HD)'}
            </button>

            <button
              type="button"
              onClick={() =>
                downloadGraphSvg(nodes, edges, groups, {
                  theme: resolvedTheme,
                  title: activeBoard?.name,
                })
              }
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs font-medium text-[var(--nv-text)] transition hover:bg-[var(--nv-hover)]"
            >
              <FileImage className="h-3.5 w-3.5 text-[var(--nv-accent)]" aria-hidden="true" />
              SVG Vector
            </button>

            <button
              type="button"
              onClick={() =>
                downloadGraphMarkdown(nodes, edges, groups, activeBoard?.name ?? 'NodeVerse')
              }
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs font-medium text-[var(--nv-text)] transition hover:bg-[var(--nv-hover)]"
            >
              <FileText className="h-3.5 w-3.5 text-[var(--nv-emerald)]" aria-hidden="true" />
              Markdown (.md)
            </button>

            <button
              type="button"
              onClick={() => downloadGraphMermaid(nodes, edges, groups)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs font-medium text-[var(--nv-text)] transition hover:bg-[var(--nv-hover)]"
            >
              <FileCode2 className="h-3.5 w-3.5 text-purple-400" aria-hidden="true" />
              Mermaid (.mmd)
            </button>

            <button
              type="button"
              onClick={() =>
                void handleCopyText('json', buildExportJson(nodes, edges, groups))
              }
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs font-medium text-[var(--nv-text)] transition hover:bg-[var(--nv-hover)]"
            >
              {copiedKey === 'json' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[var(--nv-emerald)]" aria-hidden="true" />
                  {t.exportModal.copiedBtn}
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  {isVi ? 'Chép JSON' : 'Copy JSON'}
                </>
              )}
            </button>
          </div>

          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                void handleCopyText(
                  'md',
                  buildExportMarkdown(nodes, edges, groups, activeBoard?.name ?? 'NodeVerse'),
                )
              }
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-[var(--nv-text-muted)] hover:bg-[var(--nv-hover)] hover:text-[var(--nv-text)]"
            >
              {copiedKey === 'md' ? (
                <Check className="h-3 w-3 text-[var(--nv-emerald)]" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
              {isVi ? 'Sao chép Markdown' : 'Copy Markdown'}
            </button>
            <button
              type="button"
              onClick={() =>
                void handleCopyText('mmd', buildExportMermaid(nodes, edges, groups))
              }
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-[var(--nv-text-muted)] hover:bg-[var(--nv-hover)] hover:text-[var(--nv-text)]"
            >
              {copiedKey === 'mmd' ? (
                <Check className="h-3 w-3 text-[var(--nv-emerald)]" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
              {isVi ? 'Sao chép Mermaid' : 'Copy Mermaid'}
            </button>
          </div>
        </section>

        {/* Import section */}
        <section className="rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--nv-text)]">
                {t.exportModal.importHeading}
              </h2>
              <div className="inline-flex rounded-lg border border-[var(--nv-border)] bg-[var(--nv-surface)] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setImportFormat('json')}
                  className={`rounded-md px-2 py-0.5 font-medium ${
                    importFormat === 'json'
                      ? 'bg-[var(--nv-accent)] text-white'
                      : 'text-[var(--nv-text-muted)]'
                  }`}
                >
                  JSON
                </button>
                <button
                  type="button"
                  onClick={() => setImportFormat('markdown')}
                  className={`rounded-md px-2 py-0.5 font-medium ${
                    importFormat === 'markdown'
                      ? 'bg-[var(--nv-emerald)] text-white'
                      : 'text-[var(--nv-text-muted)]'
                  }`}
                >
                  Markdown Outline
                </button>
              </div>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2.5 py-1 text-xs text-[var(--nv-accent)] hover:border-[var(--nv-accent)]">
              <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
              {t.exportModal.chooseFile}
              <input
                type="file"
                accept=".json,.md,.markdown,.txt,application/json,text/markdown"
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>
          </div>

          <textarea
            rows={5}
            value={textInput}
            onChange={(e) => {
              setTextInput(e.target.value);
              setError(null);
            }}
            placeholder={
              importFormat === 'markdown'
                ? isVi
                  ? '# Chủ đề chính\n## Nhánh 1 #tag\n- Ý con 1\n  - Chi tiết [[Nhánh 2]]\n## Nhánh 2'
                  : '# Main Topic\n## Branch 1 #tag\n- Sub-item 1\n  - Detail [[Branch 2]]\n## Branch 2'
                : t.exportModal.pastePlaceholder
            }
            className="nexus-scroll mt-3 w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] p-2.5 font-mono text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--nv-text)]">
              <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-[var(--nv-emerald)]">
                <input
                  type="radio"
                  name="import-mode"
                  checked={importMode === 'new-board'}
                  onChange={() => setImportMode('new-board')}
                />
                <PlusSquare className="h-3.5 w-3.5" aria-hidden="true" />
                {isVi ? 'Tạo bảng mới' : 'New board'}
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="radio"
                  name="import-mode"
                  checked={importMode === 'merge'}
                  onChange={() => setImportMode('merge')}
                />
                {t.exportModal.mergeMode}
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="radio"
                  name="import-mode"
                  checked={importMode === 'replace'}
                  onChange={() => setImportMode('replace')}
                />
                {t.exportModal.replaceMode}
              </label>
            </div>

            <button
              type="button"
              onClick={handleImport}
              disabled={!textInput.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-white transition hover:bg-sky-600 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              {t.exportModal.importBtn}
            </button>
          </div>

          {error && (
            <p role="alert" className="mt-2 rounded-lg bg-rose-500/15 px-3 py-2 text-xs text-rose-500">
              {error}
            </p>
          )}
        </section>
      </div>
    </NativeModal>
  );
}
