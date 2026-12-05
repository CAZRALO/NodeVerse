import React from 'react';
import { NativeModal } from './NativeModal';

const SHORTCUTS = [
  { key: 'Double-click / Double-tap', desc: 'Tạo nhanh node mới tại vị trí trỏ chuột trên canvas' },
  { key: 'Double-click Node', desc: 'Chỉnh sửa tiêu đề trực tiếp tại chỗ (Inline Edit)' },
  { key: 'Tab', desc: 'Tạo node con mới và tự động nối dây nhánh Mindmap' },
  { key: 'Enter', desc: 'Tạo node ngang cấp với node đang chọn' },
  { key: 'Delete / Backspace', desc: 'Xóa các node đang chọn hoặc cắt dây liên kết' },
  { key: 'Shift + Kéo chuột', desc: 'Chọn nhiều node cùng lúc để gom nhóm' },
  { key: 'Ctrl / Cmd + G', desc: 'Gom các node đang chọn thành một Nhóm (Group)' },
  { key: 'F2', desc: 'Sửa tên node đang chọn' },
  { key: 'Esc', desc: 'Thoát chế độ Lasso / Hủy sửa tên / Bỏ chọn' },
];

export function ShortcutsModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}): React.ReactElement {
  return (
    <NativeModal open={open} onClose={onClose} title="Phím tắt & Hướng dẫn nhanh">
      <div className="space-y-3">
        <ul className="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-slate-900/50">
          {SHORTCUTS.map((item) => (
            <li
              key={item.key}
              className="flex flex-col justify-between gap-1 px-4 py-2.5 sm:flex-row sm:items-center"
            >
              <span className="text-xs text-slate-300">{item.desc}</span>
              <kbd className="font-mono-heading w-fit shrink-0 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] font-semibold text-sky-300">
                {item.key}
              </kbd>
            </li>
          ))}
        </ul>

        <p className="text-xs leading-relaxed text-slate-400">
          Dữ liệu được lưu tức thì vào <strong className="text-slate-200">IndexedDB</strong> (hoạt động không cần mạng) và tự động đồng bộ qua <strong className="text-slate-200">Supabase Realtime</strong> khi đăng nhập.
        </p>
      </div>
    </NativeModal>
  );
}
