import type { ReactNode } from 'react';
import SortableTh, { type Sort } from '@/shared/components/SortableTh';
import ScrollableTable, { STICKY_HEAD_CLASS } from '@/shared/components/ScrollableTable';
import SelectAllCheckbox from '@/shared/components/SelectAllCheckbox';
import ItemPhoto from '@/domains/inventory/components/ItemPhoto';
import type { ItemListRow } from '@/domains/inventory/types';
import { formatDateTime } from '@/shared/lib/format-date';
import { cn } from '@/lib/utils';
import { pin, ROW_IGNORE, TABLE, TD, TD_EMPTY, TH, THEAD } from '@/shared/components/table-styles';

export type BarangColumn = {
  label: string;
  sortKey?: string;
  align?: 'left' | 'right' | 'center';
  tdClassName?: string;
  // Lebar tetap (px); wajib bila kolom ikut dibekukan lewat pinLeft.
  width?: number;
  // Kolom yang mengambil sisa lebar (satu per tabel); tanpa penanda dipakai kolom teks pertama yang tidak dibekukan. Lainnya menyusut sebesar isinya.
  grow?: boolean;
  // tanpa cell hanya kepala kolom
  cell?: (item: ItemListRow, index: number) => ReactNode;
};

export type BarangSelection = {
  selected: Map<number, ItemListRow>;
  allSelected: boolean;
  onToggleRow: (item: ItemListRow) => void;
  onToggleAll: () => void;
  checkboxClassName?: string;
  disableAllWhenEmpty?: boolean;
  // Centang baris tersembunyi sampai baris di-hover/fokus; setelah ada yang terpilih semuanya tampil (pola Google Drive). Baris perlu class `group`.
  revealOnHover?: boolean;
};

type Props = {
  rows: ItemListRow[];
  loading: boolean;
  columns: BarangColumn[];
  sort: Sort;
  onSort: (by: string) => void;
  // Tanpa `photo` kolom Foto tidak ditampilkan (foto dilihat di panel detail).
  photo?: { canUpload: boolean; onUploaded?: () => void };
  selection?: BarangSelection;
  rowActions?: (item: ItemListRow) => ReactNode;
  // Klik baris untuk membuka detail; kontrol dan overlay di dalam baris tidak memicu navigasi.
  onRowClick?: (item: ItemListRow) => void;
  rowClassName: (item: ItemListRow, index: number) => string;
  tbodyClassName?: string;
  // Bekukan N kolom pertama (centang, No, Foto bila ada, lalu `columns`) dan aksi di kanan. Kolom `columns` yang dibekukan wajib punya width.
  pinLeft?: number;
  pinRight?: boolean;
  // Ruang di bawah tabel (px) untuk baris total; lihat ScrollableTable.
  bottomReserve?: number;
};

const W = { check: 40, no: 56, foto: 72, aksi: 72, kolom: 160 };

// Tabel Data Barang: kolom No, Foto, kolom per peran, dan Aksi. Kolom centang hanya bila `selection` diisi.
export default function DataBarangTable({ rows, loading, columns, sort, onSort, photo, selection, rowActions, onRowClick, rowClassName, tbodyClassName, pinLeft = 0, pinRight = false, bottomReserve }: Props) {
  const f = photo ? 1 : 0;
  const widths = [
    ...(selection ? [W.check] : []), W.no, ...(photo ? [W.foto] : []), ...columns.map((c) => c.width ?? W.kolom), ...(rowActions ? [W.aksi] : []),
  ];
  const pr = rowActions && pinRight ? 1 : 0;
  const b = selection ? 1 : 0;
  const P = (i: number, head = false) => pin(widths, i, pinLeft, pr, head);
  // Props sel: className + style pin; `cls` digabung ke className yang ada.
  const at = (i: number, cls = '', head = false) => ({ className: cn(cls, P(i, head).className), style: P(i, head).style });
  const lead = b + 1 + f;
  const marked = columns.findIndex((c) => c.grow);
  const growIdx = marked >= 0 ? marked : columns.findIndex((c, j) => lead + j >= pinLeft && c.align !== 'right' && c.align !== 'center');
  // Kolom bebas (tidak dibekukan, bukan grow) menyusut sebesar isinya.
  const fit = (j: number) => lead + j >= pinLeft && j !== growIdx && 'w-px';
  const ALIGN = { left: '', right: 'text-right tabular-nums', center: 'text-center' };
  const colSpan = columns.length + 1 + f + Number(!!selection) + Number(!!rowActions);
  return (
    <ScrollableTable ariaLabel="Tabel Data Barang" reserve={bottomReserve}>
      <table className={cn(TABLE, 'whitespace-nowrap')}>
        <thead className={`${STICKY_HEAD_CLASS} ${THEAD}`}>
          <tr>
            {selection && (
              <th scope="col" {...at(0, TH, true)}>
                <SelectAllCheckbox
                  ariaLabel="Pilih semua barang"
                  checked={selection.allSelected}
                  indeterminate={rows.some((item) => selection.selected.has(item.id))}
                  disabled={!!selection.disableAllWhenEmpty && rows.length === 0}
                  onChange={selection.onToggleAll}
                  className={selection.checkboxClassName}
                />
              </th>
            )}
            <th scope="col" {...at(b, TH, true)}>No</th>
            {photo && <th scope="col" {...at(b + 1, TH, true)}>Foto</th>}
            {columns.map((col, j) => col.sortKey ? (
              <SortableTh key={col.label} label={col.label} sortKey={col.sortKey} sort={sort} onSort={onSort} align={col.align} {...at(lead + j, cn('px-(--cell-x) h-10 whitespace-nowrap', fit(j)), true)} />
            ) : (
              <th key={col.label} scope="col" {...at(lead + j, cn(TH, ALIGN[col.align ?? 'left'], fit(j)), true)}>{col.label}</th>
            ))}
            {rowActions && <th scope="col" {...at(widths.length - 1, cn(TH, 'text-center'), true)}>Aksi</th>}
          </tr>
        </thead>
        <tbody className={tbodyClassName}>
          {loading && (
            <tr><td colSpan={colSpan} className={TD_EMPTY}>Memuat data...</td></tr>
          )}
          {!loading && rows.length === 0 && (
            <tr><td colSpan={colSpan} className={TD_EMPTY}>Belum ada data barang.</td></tr>
          )}
          {!loading && rows.map((item, index) => (
            <tr
              key={item.id}
              className={rowClassName(item, index)}
              tabIndex={onRowClick ? 0 : undefined}
              onClick={onRowClick ? (event) => {
                // Klik dari modal yang di-portal tetap naik lewat pohon React; abaikan yang bukan dari DOM baris ini.
                if (!event.currentTarget.contains(event.target as Node)) return;
                if ((event.target as Element).closest(ROW_IGNORE)) return;
                onRowClick(item);
              } : undefined}
              onKeyDown={onRowClick ? (event) => {
                if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
                event.preventDefault();
                onRowClick(item);
              } : undefined}
            >
              {selection && (
                <td {...at(0, TD)}>
                  <input type="checkbox" aria-label={`Pilih ${item.name}`} checked={selection.selected.has(item.id)} onChange={() => selection.onToggleRow(item)} className={cn(selection.checkboxClassName, selection.revealOnHover && selection.selected.size === 0 && 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100')} />
                </td>
              )}
              <td {...at(b, cn(TD, 'text-gray-500'))}>{index + 1}</td>
              {photo && (
                <td {...at(b + 1, TD)}>
                  <ItemPhoto item={item} canUpload={photo.canUpload} onUploaded={photo.onUploaded} />
                </td>
              )}
              {columns.map((col, j) => col.cell && (
                <td key={col.label} {...at(lead + j, cn(TD, 'whitespace-nowrap', (col.tdClassName ?? '').replace(/\bp[xy]-\d+\b/g, ''), ALIGN[col.align ?? 'left'], fit(j)))}>{col.cell(item, index)}</td>
              ))}
              {rowActions && <td {...at(widths.length - 1, cn(TD, 'text-center'))}>{rowActions(item)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollableTable>
  );
}

export function getCategoryColor(kategori: string) {
  if (!kategori) return 'bg-gray-100 text-gray-700 border-gray-200/50';
  switch (kategori.toLowerCase()) {
    case 'lembaran': return 'bg-blue-100 text-blue-700 border-blue-200/50';
    case 'kayu solid': return 'bg-amber-100 text-amber-700 border-amber-200/50';
    case 'logam': return 'bg-slate-100 text-slate-700 border-slate-200/50';
    case 'finishing': return 'bg-teal-100 text-teal-700 border-teal-200/50';
    case 'aksesoris': return 'bg-pink-100 text-pink-700 border-pink-200/50';
    default: return 'bg-purple-100 text-purple-700 border-purple-200/50';
  }
}

export function KategoriBadge({ category }: { category: string }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${getCategoryColor(category)}`}>
      {category || '-'}
    </span>
  );
}

export function StokCell({ stock }: { stock: number }) {
  return (
    <span className={`font-bold ${stock < 20 ? 'text-red-600' : stock < 50 ? 'text-amber-600' : 'text-gray-800'}`}>
      {stock}
    </span>
  );
}

export function SupplierCell({ name }: { name: string }) {
  return (
    <div className="flex items-center gap-2 text-gray-600">
      <div className="w-6 h-6 rounded-md bg-gray-100 flex items-center justify-center text-xs font-bold text-gray-500">
        {name.charAt(0)}
      </div>
      <span>{name}</span>
    </div>
  );
}

// Harga terbaru, dengan tanggal harga menempel di baris kedua bila backend mengirimnya.
export function HargaCell({ price, updatedAt, currency = false }: { price: number; updatedAt?: string | null; currency?: boolean }) {
  return (
    <div className="flex flex-col">
      <span>{currency ? 'Rp ' : ''}{price.toLocaleString('id-ID')}</span>
      {updatedAt && <span className="text-xs text-gray-400">per {formatDateTime(updatedAt)}</span>}
    </div>
  );
}
