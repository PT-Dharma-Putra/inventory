"use client";

import { Columns3 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { tablePrefs, useTablePrefs } from '@/shared/lib/table-prefs';

// Tombol "Kolom" di toolbar: centang kolom yang ditampilkan. Muncul setelah tabel dengan `tableId` yang sama terpasang.
export default function ColumnChooser({ tableId }: { tableId: string }) {
  const { cols, hidden } = useTablePrefs(tableId);
  const items = cols.filter((c) => !c.locked);
  if (items.length === 0) return null;
  const count = items.filter((c) => hidden.includes(c.label)).length;
  return (
    <Popover>
      <PopoverTrigger render={<Button type="button" variant="outline" className="h-9" />}>
        <Columns3 className="size-4" />
        <span className="hidden sm:inline">Kolom{count > 0 ? ` (${items.length - count}/${items.length})` : ''}</span>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-56 p-2">
        <div className="flex max-h-72 flex-col overflow-y-auto">
          {items.map((c) => (
            <label key={c.label} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 pointer-coarse:min-h-11 text-sm text-gray-700 hover:bg-gray-50">
              <input type="checkbox" className="accent-primary" checked={!hidden.includes(c.label)} onChange={(e) => tablePrefs.setHidden(tableId, c.label, !e.target.checked)} />
              {c.label}
            </label>
          ))}
        </div>
        <button type="button" disabled={count === 0} onClick={() => tablePrefs.showAll(tableId)} className="mt-1 w-full rounded px-2 py-1.5 text-left text-sm font-medium text-primary hover:bg-primary-tint disabled:opacity-40">
          Tampilkan semua
        </button>
      </PopoverContent>
    </Popover>
  );
}
