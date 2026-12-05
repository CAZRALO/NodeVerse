import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Trash2, Ungroup } from 'lucide-react';
import { useI18n } from '../../i18n/translations';
import { useGraphStore } from '../../store/useGraphStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { NODE_COLOR_PALETTE, type GroupData } from '../../types/graph';
import { ConfirmModal } from './ConfirmModal';

export function GroupInspector({ group }: { group: GroupData }): React.ReactElement {
  const t = useI18n();
  const isVi = useSettingsStore((s) => s.locale) === 'vi';
  const nodes = useGraphStore((s) => s.nodes);
  const readOnlyPreview = useGraphStore((s) => s.readOnlyPreview);
  const updateGroup = useGraphStore((s) => s.updateGroup);
  const toggleGroupCollapsed = useGraphStore((s) => s.toggleGroupCollapsed);
  const ungroup = useGraphStore((s) => s.ungroup);
  const deleteGroupAndMembers = useGraphStore((s) => s.deleteGroupAndMembers);
  const selectSingleNode = useGraphStore((s) => s.selectSingleNode);

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const isReadOnly = Boolean(readOnlyPreview);
  const members = nodes.filter((n) => n.groupId === group.id);

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="group-name-input" className="mb-1.5 block text-xs font-medium text-[var(--nv-text-muted)]">
          {t.groupInspector.nameLabel}
        </label>
        <input
          id="group-name-input"
          type="text"
          disabled={isReadOnly}
          value={group.name}
          onChange={(e) => updateGroup(group.id, { name: e.target.value })}
          className="w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-sm font-medium text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none disabled:opacity-60"
        />
      </div>

      <div>
        <span className="mb-1.5 block text-xs font-medium text-[var(--nv-text-muted)]">
          {t.groupInspector.colorLabel}
        </span>
        <div className="flex flex-wrap gap-2">
          {NODE_COLOR_PALETTE.map((color) => {
            const active = group.color.toLowerCase() === color.toLowerCase();
            return (
              <button
                key={color}
                type="button"
                disabled={isReadOnly}
                onClick={() => updateGroup(group.id, { color })}
                aria-label={t.groupInspector.selectColorAria(color)}
                style={{ backgroundColor: color }}
                className={`h-6 w-6 rounded-full transition disabled:opacity-50 ${
                  active
                    ? 'scale-110 ring-2 ring-[var(--nv-text)] ring-offset-2 ring-offset-[var(--nv-surface)]'
                    : 'opacity-80 hover:opacity-100'
                }`}
              />
            );
          })}
        </div>
      </div>

      <button
        type="button"
        disabled={isReadOnly}
        onClick={() => toggleGroupCollapsed(group.id)}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] py-2 text-xs font-semibold text-[var(--nv-text)] transition hover:border-[var(--nv-accent)] disabled:opacity-50"
      >
        {group.collapsed ? (
          <>
            <ChevronRight className="h-4 w-4 text-[var(--nv-emerald)]" aria-hidden="true" />
            {t.groupInspector.expandBtn(members.length)}
          </>
        ) : (
          <>
            <ChevronDown className="h-4 w-4 text-[var(--nv-accent)]" aria-hidden="true" />
            {t.groupInspector.collapseBtn}
          </>
        )}
      </button>

      <div>
        <span className="mb-1.5 block text-xs font-medium text-[var(--nv-text-muted)]">
          {t.groupInspector.membersLabel(members.length)}
        </span>
        {members.length === 0 ? (
          <p className="text-xs italic text-[var(--nv-text-subtle)]">{t.groupInspector.noMembers}</p>
        ) : (
          <ul className="nexus-scroll max-h-48 space-y-1 overflow-y-auto">
            {members.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => selectSingleNode(m.id, true)}
                  className="flex w-full items-center gap-2 rounded-lg border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2.5 py-1.5 text-left text-xs text-[var(--nv-text)] transition hover:border-[var(--nv-border-strong)] hover:bg-[var(--nv-hover)]"
                >
                  <span
                    style={{ backgroundColor: m.color }}
                    className="h-2 w-2 shrink-0 rounded-full"
                  />
                  <span className="truncate">{m.title}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {!isReadOnly && (
        <div className="space-y-2 border-t border-[var(--nv-border)] pt-3">
          <button
            type="button"
            onClick={() => ungroup(group.id)}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] py-2 text-xs font-medium text-[var(--nv-text)] transition hover:bg-[var(--nv-hover)]"
          >
            <Ungroup className="h-3.5 w-3.5" aria-hidden="true" />
            {t.groupInspector.ungroupBtn}
          </button>

          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 py-2 text-xs font-medium text-rose-500 transition hover:bg-rose-500/20"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            {t.groupInspector.deleteGroupBtn}
          </button>
        </div>
      )}

      <ConfirmModal
        open={confirmDeleteOpen}
        title={isVi ? 'Xóa nhóm và toàn bộ thành viên?' : 'Delete group and members?'}
        description={
          isVi
            ? `Nhóm "${group.name}" hiện có ${members.length} node thành viên. Bạn có chắc muốn xóa nhóm này cùng tất cả node bên trong?`
            : `Group "${group.name}" contains ${members.length} member node(s). Are you sure you want to delete this group and all its nodes?`
        }
        confirmLabel={t.groupInspector.deleteGroupBtn}
        cancelLabel={isVi ? 'Hủy' : 'Cancel'}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={() => {
          setConfirmDeleteOpen(false);
          deleteGroupAndMembers(group.id);
        }}
      />
    </div>
  );
}
