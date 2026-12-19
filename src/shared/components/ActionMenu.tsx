"use client";

import type { ReactNode } from "react";
import { MoreHorizontal } from "lucide-react";
import Link from "next/link";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export type ActionMenuItem = {
  key: string;
  label: string;
  onClick?: () => void;
  href?: string;
  icon?: ReactNode;
  disabled?: boolean;
  danger?: boolean;
  hidden?: boolean;
  // Memberi garis pemisah di atas item, dipakai untuk memisahkan aksi berbahaya.
  separator?: boolean;
};

type Props = {
  label: string;
  count?: number;
  items: ActionMenuItem[];
  iconOnly?: boolean;
  // Trigger tetap ikon saja, tetapi item menu menampilkan label di samping ikon.
  showItemLabels?: boolean;
};

const triggerClass = "flex items-center gap-2 px-3 py-2 pointer-coarse:min-h-11 border border-gray-200 bg-white text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium";

// Menu aksi bersama, dibangun di atas DropdownMenu shadcn (panel di-portal, jadi tidak terpotong overflow-hidden).
export default function ActionMenu({ label, count, items, iconOnly = false, showItemLabels = false }: Props) {
  const visible = items.filter((item) => !item.hidden);
  const text = count === undefined ? label : `${label} (${count})`;
  if (visible.length === 0) return null;

  // Menu dengan satu item tidak ada gunanya: tampilkan langsung sebagai tombol.
  // Versi iconOnly (menu ⋯ per baris) menjadi tombol ikon kecil dengan tooltip/aria-label = label item.
  if (visible.length === 1) {
    const only = visible[0];
    const onlyClass = iconOnly
      ? `flex h-9 w-9 pointer-coarse:h-11 pointer-coarse:w-11 items-center justify-center rounded-lg transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40 ${only.danger ? "text-red-600 hover:bg-red-50" : "text-gray-600"}`
      : `${triggerClass} h-9 pointer-coarse:h-11 disabled:opacity-50 ${only.danger ? "text-red-600 hover:bg-red-50" : ""}`;
    const content = <>{only.icon}{!iconOnly && <span>{only.label}</span>}</>;
    if (only.href && !only.disabled) return <Link href={only.href} aria-label={only.label} title={only.label} className={onlyClass}>{content}</Link>;
    return <button type="button" onClick={only.onClick} disabled={only.disabled} aria-label={only.label} title={only.label} className={onlyClass}>{content}</button>;
  }

  // Item selalu menampilkan label; showItemLabels dipertahankan agar pemanggil lama tetap valid.
  void showItemLabels;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label={text} className={triggerClass}>
        <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
        {!iconOnly && <span className="hidden sm:inline">{text}</span>}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto min-w-56">
        {visible.map((item) => (
          <div key={item.key}>
            {item.separator && <DropdownMenuSeparator />}
            <DropdownMenuItem
              variant={item.danger ? "destructive" : "default"}
              disabled={item.disabled}
              onClick={item.href || !item.onClick ? undefined : item.onClick}
              render={item.href && !item.disabled ? <Link href={item.href} /> : undefined}
            >
              {item.icon}
              <span>{item.label}</span>
            </DropdownMenuItem>
          </div>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
