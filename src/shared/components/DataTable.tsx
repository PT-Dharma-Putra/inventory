"use client";

import React from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import type { Sort } from './SortableTh';
import { CELL_CLAMP, CELL_NUMBER, pin, ROW_IGNORE, syncScrollEdges, TD, TD_EMPTY, TH, THEAD, TR } from './table-styles';

export type Column<T> = {
  key: string;
  label: React.ReactNode;
  /** Isi sel; bawaan: row[key]. */
  render?: (row: T) => React.ReactNode;
  /** Kunci sortir yang dikirim ke API (sortBy). Tanpa ini kolom tidak bisa diurutkan. */
  sortKey?: string;
  align?: 'left' | 'right' | 'center';
  /** Lebar kolom, mis. '30%' atau '120px'. Kolom yang di-pin wajib berlebar px. */
  width?: string;
  /** Potong teks panjang jadi maksimal 2 baris; teks lengkap di title. */
  clamp?: boolean;
  /** Kolom yang mengambil sisa lebar (satu per tabel). Tanpa penanda, kolom teks pertama yang tidak di-pin dipakai. */
  grow?: boolean;
  className?: string;
};

type Props<T> = {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => React.Key;
  /** Klik baris (atau Enter/Spasi saat baris terfokus) membuka detail. */
  onRowClick?: (row: T) => void;
  sort?: Sort;
  onSort?: (sortKey: string) => void;
  loading?: boolean;
  /** Pesan saat data kosong. */
  empty?: React.ReactNode;
  /** Header menempel saat di-scroll (dipakai di dalam ScrollableTable). */
  stickyHeader?: boolean;
  rowClassName?: (row: T) => string | undefined;
  /** Bekukan N kolom pertama di kiri (tidak aktif di bawah sm); kolomnya wajib punya width px. */
  pinLeft?: number;
  /** Bekukan N kolom terakhir di kanan. */
  pinRight?: number;
  className?: string;
};

const ALIGN = { left: 'text-left', right: 'text-right', center: 'text-center' };
const JUSTIFY = { left: 'justify-start', right: 'justify-end', center: 'justify-center' };

// Tabel daftar standar: sortir di server (asc, desc, bawaan), klik baris dengan keyboard,
// skeleton saat memuat, pesan kosong. Pagination dan pencarian tetap di halaman pemanggil.
export default function DataTable<T>({
  columns, rows, rowKey, onRowClick, sort = null, onSort, loading = false,
  empty = 'Belum ada data.', stickyHeader = false, rowClassName, pinLeft = 0, pinRight = 0, className,
}: Props<T>) {
  const wrapRef = React.useRef<HTMLDivElement>(null);
  const pinned = pinLeft + pinRight > 0;
  // Lebar tetap kolom pin (px); tanpa width px dipakai 120.
  const widths = columns.map((c) => (c.width && /px$/.test(c.width) ? parseFloat(c.width) : 120));
  // Kolom lain menyusut sebesar isinya (w-px); kolom grow mengambil sisa lebar.
  const growIdx = (() => {
    const marked = columns.findIndex((c) => c.grow);
    if (marked >= 0) return marked;
    const free = columns.findIndex((c, i) => i >= pinLeft && i < columns.length - pinRight && c.align !== 'right' && c.align !== 'center');
    return free;
  })();
  const container = () => wrapRef.current?.querySelector<HTMLElement>('[data-slot=table-container]');
  const sync = () => { const c = container(); if (wrapRef.current && c) syncScrollEdges(wrapRef.current, c); };
  React.useEffect(() => {
    if (!pinned) return;
    sync();
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinned, rows, columns.length]);

  const cell = (row: T, col: Column<T>) => {
    const value = col.render ? col.render(row) : ((row as Record<string, unknown>)[col.key] as React.ReactNode);
    if (!col.clamp) return value;
    return <span className={CELL_CLAMP} title={typeof value === 'string' ? value : undefined}>{value}</span>;
  };

  const table = (
    <Table className={cn('border-collapse', className)}>
      <TableHeader className={cn(THEAD, stickyHeader && 'sticky top-0 z-10')}>
        <TableRow className="hover:bg-transparent border-gray-200">
          {columns.map((col, ci) => {
            const p = pin(widths, ci, pinLeft, pinRight, true);
            const align = col.align ?? 'left';
            const active = !!col.sortKey && sort?.by === col.sortKey;
            const Icon = !active ? ArrowUpDown : sort!.dir === 'asc' ? ArrowUp : ArrowDown;
            return (
              <TableHead
                key={col.key}
                scope="col"
                style={p.style ?? (col.width ? { width: col.width } : undefined)}
                aria-sort={col.sortKey ? (active ? (sort!.dir === 'asc' ? 'ascending' : 'descending') : 'none') : undefined}
                className={cn(TH, ALIGN[align], !p.className && !col.width && ci !== growIdx && 'w-px', col.className, p.className)}
              >
                {col.sortKey && onSort ? (
                  <button type="button" onClick={() => onSort(col.sortKey!)} className={cn('group/th inline-flex w-full items-center gap-1 hover:text-gray-900', active ? 'font-semibold text-gray-900' : 'font-medium', JUSTIFY[align])}>
                    <span>{col.label}</span>
                    <Icon aria-hidden className={cn('size-3', active ? 'text-primary' : 'text-gray-300 opacity-0 group-hover/th:opacity-100 group-focus-visible/th:opacity-100')} />
                  </button>
                ) : col.label}
              </TableHead>
            );
          })}
        </TableRow>
      </TableHeader>
      <TableBody>
        {loading ? (
          Array.from({ length: 5 }, (_, i) => (
            <TableRow key={`sk-${i}`} className={TR} aria-hidden>
              {columns.map((col) => (
                <TableCell key={col.key} className={TD}><Skeleton className="h-4 w-3/4" /></TableCell>
              ))}
            </TableRow>
          ))
        ) : rows.length === 0 ? (
          <TableRow className="hover:bg-transparent">
            <TableCell colSpan={columns.length} className={TD_EMPTY}>{empty}</TableCell>
          </TableRow>
        ) : (
          rows.map((row) => (
            <TableRow
              key={rowKey(row)}
              tabIndex={onRowClick ? 0 : undefined}
              className={cn(TR, onRowClick && 'cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary', rowClassName?.(row))}
              onClick={onRowClick ? (event) => {
                // Klik dari portal (modal) atau kontrol di dalam baris tidak membuka detail.
                if (!event.currentTarget.contains(event.target as Node)) return;
                if ((event.target as Element).closest(ROW_IGNORE)) return;
                onRowClick(row);
              } : undefined}
              onKeyDown={onRowClick ? (event) => {
                if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
                event.preventDefault();
                onRowClick(row);
              } : undefined}
            >
              {columns.map((col, ci) => {
                const p = pin(widths, ci, pinLeft, pinRight);
                return (
                  <TableCell key={col.key} style={p.style} className={cn(TD, 'whitespace-nowrap', ALIGN[col.align ?? 'left'], col.align === 'right' && CELL_NUMBER, !p.className && !col.width && ci !== growIdx && 'w-px', col.className, p.className)}>
                    {cell(row, col)}
                  </TableCell>
                );
              })}
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  );
  if (!pinned) return table;
  return <div ref={wrapRef} onScrollCapture={sync}>{table}</div>;
}
