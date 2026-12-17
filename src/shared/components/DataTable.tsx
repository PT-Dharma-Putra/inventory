"use client";

import React from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import type { Sort } from './SortableTh';
import { CELL_CLAMP, CELL_NUMBER, TD, TD_EMPTY, TH, THEAD, TR } from './table-styles';

export type Column<T> = {
  key: string;
  label: React.ReactNode;
  /** Isi sel; bawaan: row[key]. */
  render?: (row: T) => React.ReactNode;
  /** Kunci sortir yang dikirim ke API (sortBy). Tanpa ini kolom tidak bisa diurutkan. */
  sortKey?: string;
  align?: 'left' | 'right' | 'center';
  /** Lebar kolom, mis. '30%' atau '120px'. */
  width?: string;
  /** Potong teks panjang jadi maksimal 2 baris; teks lengkap di title. */
  clamp?: boolean;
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
  className?: string;
};

const ALIGN = { left: 'text-left', right: 'text-right', center: 'text-center' };
const JUSTIFY = { left: 'justify-start', right: 'justify-end', center: 'justify-center' };

// Tabel daftar standar: sortir di server (asc, desc, bawaan), klik baris dengan keyboard,
// skeleton saat memuat, pesan kosong. Pagination dan pencarian tetap di halaman pemanggil.
export default function DataTable<T>({
  columns, rows, rowKey, onRowClick, sort = null, onSort, loading = false,
  empty = 'Belum ada data.', stickyHeader = false, rowClassName, className,
}: Props<T>) {
  const cell = (row: T, col: Column<T>) => {
    const value = col.render ? col.render(row) : ((row as Record<string, unknown>)[col.key] as React.ReactNode);
    if (!col.clamp) return value;
    return <span className={CELL_CLAMP} title={typeof value === 'string' ? value : undefined}>{value}</span>;
  };

  return (
    <Table className={cn('border-collapse', className)}>
      <TableHeader className={cn(THEAD, stickyHeader && 'sticky top-0 z-10')}>
        <TableRow className="hover:bg-transparent border-gray-200">
          {columns.map((col) => {
            const align = col.align ?? 'left';
            const active = !!col.sortKey && sort?.by === col.sortKey;
            const Icon = !active ? ArrowUpDown : sort!.dir === 'asc' ? ArrowUp : ArrowDown;
            return (
              <TableHead
                key={col.key}
                scope="col"
                style={col.width ? { width: col.width } : undefined}
                aria-sort={col.sortKey ? (active ? (sort!.dir === 'asc' ? 'ascending' : 'descending') : 'none') : undefined}
                className={cn(TH, 'text-gray-500', ALIGN[align], col.className)}
              >
                {col.sortKey && onSort ? (
                  <button type="button" onClick={() => onSort(col.sortKey!)} className={cn('inline-flex w-full items-center gap-1.5 font-medium hover:text-gray-900', JUSTIFY[align])}>
                    <span>{col.label}</span>
                    <Icon aria-hidden className={cn('size-3.5', active ? 'text-primary' : 'text-gray-300')} />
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
                if ((event.target as Element).closest('button, a, input, select, textarea, label, [data-row-click-ignore]')) return;
                onRowClick(row);
              } : undefined}
              onKeyDown={onRowClick ? (event) => {
                if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
                event.preventDefault();
                onRowClick(row);
              } : undefined}
            >
              {columns.map((col) => (
                <TableCell key={col.key} className={cn(TD, ALIGN[col.align ?? 'left'], col.align === 'right' && CELL_NUMBER, col.className)}>
                  {cell(row, col)}
                </TableCell>
              ))}
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  );
}
