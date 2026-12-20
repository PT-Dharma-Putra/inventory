"use client";

import React from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronRight } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import type { Sort } from './SortableTh';
import ColumnPrefs from './ColumnPrefs';
import { CARD, CELL_CLAMP, CELL_NUMBER, PIN_ZEBRA, pin, ROW_IGNORE, syncScrollEdges, TD, TD_EMPTY, TH, THEAD, TR } from './table-styles';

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
  /** Kolom ini disembunyikan di tampilan kartu (hanya berlaku bila `cards`). */
  hideInCards?: boolean;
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
  /** Teks untuk pembaca layar selama baris placeholder tampil. */
  loadingLabel?: string;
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
  /**
   * Di bawah sm tiap baris tampil sebagai kartu (CSS saja, DOM tetap satu): kolom tampak pertama = judul kartu, sel lain
   * menampilkan labelnya lewat data-label. Kolom beku tidak berlaku; header tersisa sebagai tombol sortir. Tanpa ini, tabel menggulir ke samping.
   */
  cards?: boolean;
  /** Aktifkan pilih kolom dan tarik lebar kolom (lihat ColumnPrefs); pasangkan dengan `tableId` pada ListToolbar. */
  tableId?: string;
  /**
   * Baris yang bisa dibuka (daftar dokumen dengan baris isi): kolom chevron sempit ditambahkan di kiri,
   * klik baris membuka/menutup `render(row)` di bawahnya, dan baris yang tidak bisa dibuka tetap memanggil onRowClick.
   * Baris diberi zebra supaya satu dokumen (baris + isinya) terbaca satu warna.
   */
  expand?: { canExpand?: (row: T) => boolean; render: (row: T) => React.ReactNode; label?: (row: T) => string };
};

const CHEVRON_W = 32;
const ALIGN = { left: 'text-left', right: 'text-right', center: 'text-center' };
const JUSTIFY = { left: 'justify-start', right: 'justify-end', center: 'justify-center' };

// Tabel daftar standar: sortir di server (asc, desc, bawaan), klik baris dengan keyboard,
// skeleton saat memuat, pesan kosong. Pagination dan pencarian tetap di halaman pemanggil.
export default function DataTable<T>({
  columns: baseColumns, rows, rowKey, onRowClick, sort = null, onSort, loading = false, loadingLabel = 'Memuat data...',
  empty = 'Belum ada data.', stickyHeader = false, rowClassName, pinLeft: basePinLeft = 0, pinRight = 0, className, expand, tableId, cards = false,
}: Props<T>) {
  const [open, setOpen] = React.useState<Set<React.Key>>(() => new Set());
  const can = (row: T) => !!expand && (expand.canExpand?.(row) ?? true);
  const toggle = (key: React.Key, to?: boolean) => setOpen((prev) => {
    const next = new Set(prev);
    if (to ?? !next.has(key)) next.add(key); else next.delete(key);
    return next;
  });
  const columns: Column<T>[] = expand ? [{ key: '__expand', label: '', width: `${CHEVRON_W}px`, className: 'px-1 text-center', render: () => null }, ...baseColumns] : baseColumns;
  const pinLeft = expand && basePinLeft > 0 ? basePinLeft + 1 : basePinLeft;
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

  // Mode kartu: peran ARIA ditulis eksplisit karena display blok/flex membuat browser melepas semantik tabel.
  const role = (r: string) => (cards ? { role: r } : {});
  const titleKey = cards ? columns.find((c) => c.key !== '__expand' && !c.hideInCards)?.key : undefined;
  const sortBar = cards && !!onSort && columns.some((c) => c.sortKey && !c.hideInCards);
  const cardCell = (col: Column<T>) => !cards ? undefined : col.key === '__expand' ? CARD.expand : col.hideInCards ? CARD.hide : cn(CARD.td, col.key === titleKey && CARD.title);

  const table = (
    <Table className={cn('border-collapse', cards && CARD.table, className)} data-cards={cards ? '' : undefined} {...role('table')}>
      <TableHeader className={cn(THEAD, stickyHeader && 'sticky top-0 z-10', cards && (sortBar ? CARD.thead : CARD.theadHide))} {...role('rowgroup')}>
        <TableRow className={cn('hover:bg-transparent border-gray-200', cards && CARD.headRow)} {...role('row')}>
          {columns.map((col, ci) => {
            const p = pin(widths, ci, pinLeft, pinRight, true);
            const align = col.align ?? 'left';
            const active = !!col.sortKey && sort?.by === col.sortKey;
            const Icon = !active ? ArrowUpDown : sort!.dir === 'asc' ? ArrowUp : ArrowDown;
            return (
              <TableHead
                key={col.key}
                scope="col"
                {...role('columnheader')}
                style={p.style ?? (col.width ? { width: col.width } : undefined)}
                aria-sort={col.sortKey ? (active ? (sort!.dir === 'asc' ? 'ascending' : 'descending') : 'none') : undefined}
                className={cn(TH, ALIGN[align], !p.className && !col.width && (ci !== growIdx ? 'w-px' : 'w-full'), col.className, p.className, cards && (col.sortKey && onSort && !col.hideInCards ? CARD.thSort : CARD.th))}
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
      <TableBody className={cn(cards && CARD.tbody)} {...role('rowgroup')}>
        {loading ? (
          Array.from({ length: 5 }, (_, i) => (
            <TableRow key={`sk-${i}`} className={cn(TR, cards && CARD.tr)} {...role('row')}>
              {columns.map((col, ci) => (
                <TableCell key={col.key} className={cn(TD, cards && (ci < 3 && col.key !== '__expand' ? CARD.td : CARD.hide))} {...role('cell')}>
                  {i === 0 && ci === 0 && <span role="status" className="sr-only">{loadingLabel}</span>}
                  <Skeleton aria-hidden className="h-4 w-3/4" />
                </TableCell>
              ))}
            </TableRow>
          ))
        ) : rows.length === 0 ? (
          <TableRow className={cn('hover:bg-transparent', cards && CARD.full)} {...role('row')}>
            <TableCell colSpan={columns.length} className={cn(TD_EMPTY, cards && CARD.full)} {...role('cell')}>{empty}</TableCell>
          </TableRow>
        ) : (
          rows.flatMap((row, ri) => {
            const key = rowKey(row);
            const expandable = can(row);
            const opened = expandable && open.has(key);
            const click = expandable ? () => toggle(key) : onRowClick ? () => onRowClick(row) : undefined;
            const interactive = !!click;
            const zebra = expand && ri % 2 === 1 ? PIN_ZEBRA : undefined;
            const main = (
              <TableRow
                key={key}
                tabIndex={interactive ? 0 : undefined}
                aria-expanded={expandable ? opened : undefined}
                {...role('row')}
                className={cn(TR, cards && CARD.tr, cards && expandable && CARD.trExpand, zebra, interactive && 'cursor-pointer', opened && 'bg-primary-tint [--pin-bg:var(--primary-tint)]', rowClassName?.(row))}
                onClick={click ? (event) => {
                  // Klik dari portal (modal) atau kontrol di dalam baris tidak membuka detail.
                  if (!event.currentTarget.contains(event.target as Node)) return;
                  if ((event.target as Element).closest(ROW_IGNORE)) return;
                  click();
                } : undefined}
                onKeyDown={click ? (event) => {
                  if (event.target !== event.currentTarget) return;
                  if (expandable && event.key === 'ArrowRight') toggle(key, true);
                  else if (expandable && event.key === 'ArrowLeft') toggle(key, false);
                  else if (event.key === 'Enter' || event.key === ' ') click();
                  else return;
                  event.preventDefault();
                } : undefined}
              >
                {columns.map((col, ci) => {
                  const p = pin(widths, ci, pinLeft, pinRight);
                  return (
                    <TableCell key={col.key} style={p.style} {...role('cell')} data-label={cards && typeof col.label === 'string' ? col.label : undefined} className={cn(TD, 'whitespace-nowrap', ALIGN[col.align ?? 'left'], col.align === 'right' && CELL_NUMBER, !p.className && !col.width && (ci !== growIdx ? 'w-px' : 'w-full'), col.className, p.className, cardCell(col))}>
                      {col.key === '__expand' ? (expandable && (
                        <button type="button" onClick={() => toggle(key)} aria-expanded={opened} aria-label={`${opened ? 'Tutup' : 'Buka'} rincian ${expand?.label?.(row) ?? ''}`.trim()} className="p-0.5 rounded text-gray-500 hover:text-gray-900 hover:bg-gray-200/60">
                          <ChevronRight className={cn('size-4 transition-transform', opened && 'rotate-90')} />
                        </button>
                      )) : cell(row, col)}
                    </TableCell>
                  );
                })}
              </TableRow>
            );
            if (!opened) return [main];
            return [main, (
              <TableRow key={`${String(key)}-sub`} className={cn('border-b border-gray-100 hover:bg-transparent', zebra, cards && CARD.full)} {...role('row')}>
                <TableCell colSpan={columns.length} className={cn('p-0', cards && CARD.full)} {...role('cell')}>
                  <div className={cn('py-2', cards ? 'px-3 sm:pl-14 sm:pr-6' : 'pl-14 pr-6')}>{expand!.render(row)}</div>
                </TableCell>
              </TableRow>
            )];
          })
        )}
      </TableBody>
    </Table>
  );
  if (!pinned && !tableId) return table;
  return <div ref={wrapRef} onScrollCapture={pinned ? sync : undefined}>{table}{tableId && <ColumnPrefs tableId={tableId} rootRef={wrapRef} />}</div>;
}
