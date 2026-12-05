import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, FileUp, Upload } from 'lucide-react';
import { useI18n } from '../../i18n/translations';
import { useGraphStore } from '../../store/useGraphStore';
import { buildExportJson, downloadGraphJson, parseAndValidateGraphJson } from '../../utils/exportImport';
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
  const nodes = useGraphStore((s) => s.nodes);
  const edges = useGraphStore((s) => s.edges);
  const groups = useGraphStore((s) => s.groups);
  const importGraph = useGraphStore((s) => s.importGraph);

  const [jsonInput, setJsonInput] = useState('');
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('replace');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleDownload = () => {
    downloadGraphJson(nodes, edges, groups);
  };

  const handleCopy = async () => {
    const json = buildExportJson(nodes, edges, groups);
    try {
      await navigator.clipboard.writeText(json);
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      setError(t.exportModal.clipboardError);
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
    setJsonInput(text);
    setError(null);
  };

  const handleImport = async () => {
    setError(null);
    const parsed = parseAndValidateGraphJson(jsonInput);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    await importGraph(parsed.payload, importMode);
    setJsonInput('');
    onClose();
  };

  return (
    <NativeModal open={open} onClose={onClose} title={t.exportModal.title}>
      <div className="space-y-4">
        {/* Export section */}
        <section className="rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)] p-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--nv-text)]">
            {t.exportModal.exportHeading}
          </h2>
          <p className="mt-1 text-xs text-[var(--nv-text-muted)]">
            {t.exportModal.exportDesc(nodes.length, edges.length, groups.length)}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-600"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {t.exportModal.downloadBtn}
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3.5 py-2 text-xs font-medium text-[var(--nv-text)] transition hover:bg-[var(--nv-hover)]"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-[var(--nv-emerald)]" aria-hidden="true" />
                  {t.exportModal.copiedBtn}
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  {t.exportModal.copyBtn}
                </>
              )}
            </button>
          </div>
        </section>

        {/* Import section */}
        <section className="rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)] p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--nv-text)]">
              {t.exportModal.importHeading}
            </h2>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2.5 py-1 text-xs text-[var(--nv-accent)] hover:border-[var(--nv-accent)]">
              <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
              {t.exportModal.chooseFile}
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>
          </div>

          <textarea
            rows={6}
            value={jsonInput}
            onChange={(e) => {
              setJsonInput(e.target.value);
              setError(null);
            }}
            placeholder={t.exportModal.pastePlaceholder}
            className="nexus-scroll mt-3 w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] p-2.5 font-mono text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-xs text-[var(--nv-text)]">
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="radio"
                  name="import-mode"
                  checked={importMode === 'replace'}
                  onChange={() => setImportMode('replace')}
                />
                {t.exportModal.replaceMode}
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
            </div>

            <button
              type="button"
              onClick={handleImport}
              disabled={!jsonInput.trim()}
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
