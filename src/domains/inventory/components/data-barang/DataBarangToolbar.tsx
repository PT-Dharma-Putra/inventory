import type { ReactNode } from 'react';
import { Filter } from 'lucide-react';
import ListToolbar from '@/shared/components/ListToolbar';

type Props = {
  searchValue: string;
  onSearchChange: (value: string) => void;
  // tombol aksi massal dan ekspor, di kiri tombol filter
  bulkActions?: ReactNode;
  filter?: ReactNode;
  // tombol di kanan tombol filter (tambah data)
  trailing?: ReactNode;
  placeholder?: string;
};

export default function DataBarangToolbar({ searchValue, onSearchChange, bulkActions, filter, trailing, placeholder = "Cari kode atau nama barang..." }: Props) {
  return (
    <ListToolbar
      searchValue={searchValue}
      onSearchChange={onSearchChange}
      placeholder={placeholder}
      actions={<>{bulkActions}{filter}{trailing}</>}
    />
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
