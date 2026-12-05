import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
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
import {
  buildExportFreeMind,
  buildExportOpml,
  downloadGraphFreeMind,
  downloadGraphOpml,
  parseFreeMindToGraph,
  parseMermaidToGraph,
  parseNotebookLmToGraph,
  parseOpmlToGraph,
} from '../../utils/mindmapConnectors';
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

  const [importFormat, setImportFormat] = useState<'auto' | 'json' | 'markdown' | 'opml' | 'freemind' | 'mermaid'>('auto');
  const [textInput, setTextInput] = useState('');
  const [importMode, setImportMode] = useState<'new-board' | 'merge' | 'replace'>('new-board');
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [downloadedKey, setDownloadedKey] = useState<string | null>(null);
  const [exportingPng, setExportingPng] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const downloadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (downloadTimerRef.current) clearTimeout(downloadTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setConfirmReplace(false);
  }, [open, importMode, importFormat, textInput]);

  const markCopied = (key: string) => {
    setCopiedKey(key);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopiedKey(null), 1800);
  };

  const markDownloaded = (key: string) => {
    setDownloadedKey(key);
    if (downloadTimerRef.current) clearTimeout(downloadTimerRef.current);
    downloadTimerRef.current = setTimeout(() => setDownloadedKey(null), 1800);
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
      markDownloaded('png');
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
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.opml')) {
      setImportFormat('opml');
    } else if (lower.endsWith('.xml')) {
      if (/<map[\s>]/i.test(text)) {
        setImportFormat('freemind');
      } else if (/<opml[\s>]/i.test(text)) {
        setImportFormat('opml');
      } else {
        setImportFormat('auto');
      }
    } else if (lower.endsWith('.mm')) {
      setImportFormat('freemind');
    } else if (lower.endsWith('.mmd') || lower.endsWith('.mermaid')) {
      setImportFormat('mermaid');
    } else if (lower.endsWith('.md') || lower.endsWith('.markdown') || lower.endsWith('.txt')) {
      setImportFormat('markdown');
    } else if (lower.endsWith('.json')) {
      setImportFormat('json');
    } else {
      setImportFormat('auto');
    }
    setTextInput(text);
    setError(null);
  };

  const handleImport = async () => {
    setError(null);
    const trimmed = textInput.trim();
    const detectedFormat =
      importFormat !== 'auto'
        ? importFormat
        : trimmed.startsWith('{') || /^\[\s*\{/.test(trimmed)
          ? 'json'
          : /<opml[\s>]/i.test(trimmed)
            ? 'opml'
            : /<map[\s>]/i.test(trimmed)
              ? 'freemind'
              : /^(mindmap|flowchart|graph)\b/im.test(trimmed) ||
                  /^```(?:mermaid)?[ \t]*\r?\n\s*(mindmap|flowchart|graph)\b/im.test(trimmed)
                ? 'mermaid'
                : 'markdown';

    const parsed =
      detectedFormat === 'opml'
        ? parseOpmlToGraph(textInput, activeBoardId)
        : detectedFormat === 'freemind'
          ? parseFreeMindToGraph(textInput, activeBoardId)
          : detectedFormat === 'mermaid'
            ? parseMermaidToGraph(textInput, activeBoardId)
            : detectedFormat === 'markdown'
              ? (() => {
                  const md = parseMarkdownOutlineToGraph(textInput, activeBoardId);
                  return md.ok ? md : parseNotebookLmToGraph(textInput, activeBoardId);
                })()
              : parseAndValidateGraphJson(textInput);

    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }

    if (importMode === 'replace' && nodes.length > 0 && !confirmReplace) {
      setConfirmReplace(true);
      return;
    }

    await importGraph(
      parsed.payload,
      importMode,
      importMode === 'new-board' ? parsed.payload.nodes[0]?.title : undefined,
    );
    setConfirmReplace(false);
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
              onClick={() => {
                downloadGraphJson(nodes, edges, groups);
                markDownloaded('json');
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-600"
            >
              {downloadedKey === 'json' ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              JSON
            </button>

            <button
              type="button"
              onClick={() => void handleDownloadPng()}
              disabled={exportingPng}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-500 px-3 py-2 text-xs font-semibold text-white transition hover:bg-sky-600 disabled:opacity-50"
            >
              {downloadedKey === 'png' ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {exportingPng ? 'PNG...' : 'PNG (2x HD)'}
            </button>

            <button
              type="button"
              onClick={() => {
                downloadGraphSvg(nodes, edges, groups, {
                  theme: resolvedTheme,
                  title: activeBoard?.name,
                });
                markDownloaded('svg');
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs font-medium text-[var(--nv-text)] transition hover:bg-[var(--nv-hover)]"
            >
              {downloadedKey === 'svg' ? (
                <Check className="h-3.5 w-3.5 text-[var(--nv-emerald)]" aria-hidden="true" />
              ) : (
                <FileImage className="h-3.5 w-3.5 text-[var(--nv-accent)]" aria-hidden="true" />
              )}
              SVG Vector
            </button>

            <button
              type="button"
              onClick={() => {
                downloadGraphMarkdown(nodes, edges, groups, activeBoard?.name ?? 'NodeVerse');
                markDownloaded('md');
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs font-medium text-[var(--nv-text)] transition hover:bg-[var(--nv-hover)]"
            >
              {downloadedKey === 'md' ? (
                <Check className="h-3.5 w-3.5 text-[var(--nv-emerald)]" aria-hidden="true" />
              ) : (
                <FileText className="h-3.5 w-3.5 text-[var(--nv-emerald)]" aria-hidden="true" />
              )}
              Markdown (.md)
            </button>

            <button
              type="button"
              onClick={() => {
                downloadGraphMermaid(nodes, edges, groups);
                markDownloaded('mmd');
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs font-medium text-[var(--nv-text)] transition hover:bg-[var(--nv-hover)]"
            >
              {downloadedKey === 'mmd' ? (
                <Check className="h-3.5 w-3.5 text-[var(--nv-emerald)]" aria-hidden="true" />
              ) : (
                <FileCode2 className="h-3.5 w-3.5 text-purple-400" aria-hidden="true" />
              )}
              Mermaid (.mmd)
            </button>

            <button
              type="button"
              onClick={() => {
                downloadGraphOpml(nodes, edges, activeBoard?.name ?? 'NodeVerse');
                markDownloaded('opml');
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs font-medium text-[var(--nv-text)] transition hover:bg-[var(--nv-hover)]"
            >
              {downloadedKey === 'opml' ? (
                <Check className="h-3.5 w-3.5 text-[var(--nv-emerald)]" aria-hidden="true" />
              ) : (
                <FileCode2 className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              )}
              OPML (XMind / MindNode)
            </button>

            <button
              type="button"
              onClick={() => {
                downloadGraphFreeMind(nodes, edges, activeBoard?.name ?? 'NodeVerse');
                markDownloaded('mm');
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs font-medium text-[var(--nv-text)] transition hover:bg-[var(--nv-hover)]"
            >
              {downloadedKey === 'mm' ? (
                <Check className="h-3.5 w-3.5 text-[var(--nv-emerald)]" aria-hidden="true" />
              ) : (
                <FileCode2 className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
              )}
              FreeMind (.mm)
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
            <button
              type="button"
              onClick={() =>
                void handleCopyText('opml', buildExportOpml(nodes, edges, activeBoard?.name ?? 'NodeVerse'))
              }
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-[var(--nv-text-muted)] hover:bg-[var(--nv-hover)] hover:text-[var(--nv-text)]"
            >
              {copiedKey === 'opml' ? (
                <Check className="h-3 w-3 text-[var(--nv-emerald)]" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
              {isVi ? 'Sao chép OPML' : 'Copy OPML'}
            </button>
            <button
              type="button"
              onClick={() =>
                void handleCopyText('mm', buildExportFreeMind(nodes, edges, activeBoard?.name ?? 'NodeVerse'))
              }
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-[var(--nv-text-muted)] hover:bg-[var(--nv-hover)] hover:text-[var(--nv-text)]"
            >
              {copiedKey === 'mm' ? (
                <Check className="h-3 w-3 text-[var(--nv-emerald)]" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
              {isVi ? 'Sao chép FreeMind' : 'Copy FreeMind'}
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
              <div className="inline-flex flex-wrap rounded-lg border border-[var(--nv-border)] bg-[var(--nv-surface)] p-0.5 text-[11px]">
                {(
                  [
                    { id: 'auto', label: isVi ? 'Tự nhận diện' : 'Auto' },
                    { id: 'json', label: 'JSON' },
                    { id: 'markdown', label: 'Markdown' },
                    { id: 'opml', label: 'OPML' },
                    { id: 'freemind', label: '.mm' },
                    { id: 'mermaid', label: 'Mermaid' },
                  ] as const
                ).map((fmt) => (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => setImportFormat(fmt.id)}
                    className={`rounded-md px-2 py-0.5 font-medium ${
                      importFormat === fmt.id
                        ? 'bg-[var(--nv-accent)] text-white'
                        : 'text-[var(--nv-text-muted)]'
                    }`}
                  >
                    {fmt.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2.5 py-1 text-xs text-[var(--nv-accent)] hover:border-[var(--nv-accent)]">
              <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
              {t.exportModal.chooseFile}
              <input
                type="file"
                accept=".json,.md,.markdown,.txt,.opml,.mm,.mmd,.mermaid,.xml,application/json,text/markdown,text/xml"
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
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-40 ${
                confirmReplace ? 'bg-rose-500 hover:bg-rose-600' : 'bg-sky-500 hover:bg-sky-600'
              }`}
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              {confirmReplace
                ? isVi
                  ? 'Xác nhận ghi đè'
                  : 'Confirm Replace'
                : t.exportModal.importBtn}
            </button>
          </div>

          {confirmReplace && (
            <div
              role="alert"
              className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-500"
            >
              <span className="inline-flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                {isVi
                  ? `Thao tác này sẽ thay thế toàn bộ ${nodes.length} node hiện tại trong bảng "${activeBoard?.name ?? 'Board'}". Nhấn "Xác nhận ghi đè" để tiếp tục.`
                  : `This will replace all ${nodes.length} current nodes in "${activeBoard?.name ?? 'Board'}". Click "Confirm Replace" to continue.`}
              </span>
              <button
                type="button"
                onClick={() => setConfirmReplace(false)}
                className="rounded-lg border border-rose-500/40 px-2.5 py-1 text-[11px] font-semibold hover:bg-rose-500/15"
              >
                {isVi ? 'Hủy' : 'Cancel'}
              </button>
            </div>
          )}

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
