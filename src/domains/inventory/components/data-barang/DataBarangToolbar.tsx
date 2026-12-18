import { Filter } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import ListToolbar from '@/shared/components/ListToolbar';

type Props = {
  searchValue: string;
  onSearchChange: (value: string) => void;
  /** Filter inline (BarangFilterPanel) di samping kolom cari. */
  filters?: ReactNode;
  /** Bar pilihan baris; menggantikan toolbar saat ada yang dipilih. */
  selection?: ComponentProps<typeof ListToolbar>['selection'];
  /** Kanan: Mode edit (dan menu aksi lain). */
  trailing?: ReactNode;
  // Layar non-barang yang masih memakai pola lama (tombol aksi + tombol filter ikon).
  bulkActions?: ReactNode;
  filter?: ReactNode;
  placeholder?: string;
  /** Tombol Kolom untuk DataBarangTable ber-`tableId` yang sama. */
  tableId?: string;
};

export default function DataBarangToolbar({ searchValue, onSearchChange, filters, selection, trailing, bulkActions, filter, placeholder = "Cari kode atau nama barang...", tableId }: Props) {
  return (
    <ListToolbar searchValue={searchValue} onSearchChange={onSearchChange} placeholder={placeholder} actions={<>{bulkActions}{filter}{trailing}</>} selection={selection} tableId={tableId}>
      {filters}
    </ListToolbar>
  );
}
// Tombol ikon Filter yang membuka panel filter; jumlah filter aktif ada di label aksesibilitas dan lencana kecil.
export function FilterToggle({ open, count, onToggle }: { open: boolean; count: number; onToggle: () => void }) {
  const label = `Filter${count > 0 ? ` (${count})` : ''}`;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-label={label}
      title={label}
      className={`relative inline-flex size-9 items-center justify-center rounded-lg transition-colors ${open || count > 0 ? 'bg-primary-tint text-primary' : 'text-gray-600 hover:bg-gray-100'}`}
    >
      <Filter className="w-4 h-4" />
      {count > 0 && <span aria-hidden="true" className="absolute right-1 top-1 size-2 rounded-full bg-primary" />}
    </button>
  );
}
