import React, { useState } from 'react';
import { Check, Copy, Download, FileUp, Upload } from 'lucide-react';
import { useGraphStore } from '../../store/useGraphStore';
import { buildExportJson, downloadGraphJson, parseAndValidateGraphJson } from '../../utils/exportImport';
import { NativeModal } from './NativeModal';

export function ExportImportModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}): React.ReactElement {
  const nodes = useGraphStore((s) => s.nodes);
  const edges = useGraphStore((s) => s.edges);
  const groups = useGraphStore((s) => s.groups);
  const importGraph = useGraphStore((s) => s.importGraph);

  const [jsonInput, setJsonInput] = useState('');
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('replace');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleDownload = () => {
    downloadGraphJson(nodes, edges, groups);
  };

  const handleCopy = async () => {
    const json = buildExportJson(nodes, edges, groups);
    try {
      await navigator.clipboard.writeText(json);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('Không thể truy cập clipboard. Hãy dùng nút Tải file JSON.');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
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
    <NativeModal open={open} onClose={onClose} title="Xuất / Nhập dữ liệu JSON">
      <div className="space-y-5">
        {/* Export section */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Sao lưu (Export JSON)
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Xuất toàn bộ {nodes.length} node, {edges.length} liên kết và {groups.length} nhóm.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Tải file .JSON
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                  Đã sao chép
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  Sao chép JSON
                </>
              )}
            </button>
          </div>
        </section>

        {/* Import section */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Khôi phục / Nhập (Import JSON)
            </h2>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-sky-300 hover:border-sky-400">
              <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
              Chọn tệp .json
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
            placeholder='Dán nội dung JSON vào đây hoặc chọn tệp .json...'
            className="nexus-scroll mt-3 w-full rounded-xl border border-slate-700 bg-slate-950/90 p-2.5 font-mono text-xs text-slate-200 focus:border-sky-400 focus:outline-none"
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-xs text-slate-300">
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="radio"
                  name="import-mode"
                  checked={importMode === 'replace'}
                  onChange={() => setImportMode('replace')}
                />
                Thay thế sơ đồ
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="radio"
                  name="import-mode"
                  checked={importMode === 'merge'}
                  onChange={() => setImportMode('merge')}
                />
                Gộp thêm
              </label>
            </div>

            <button
              type="button"
              onClick={handleImport}
              disabled={!jsonInput.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Nhập dữ liệu
            </button>
          </div>

          {error && (
            <p role="alert" className="mt-2 rounded-lg bg-rose-950/60 px-3 py-2 text-xs text-rose-300">
              {error}
            </p>
          )}
        </section>
      </div>
    </NativeModal>
  );
}
