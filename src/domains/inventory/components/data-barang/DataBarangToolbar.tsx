import type { ReactNode } from 'react';
import { Search, Filter } from 'lucide-react';

const SEARCH_INPUT_CLASS = "block w-full pl-10 pr-3 py-1.5 border border-gray-200 rounded-lg leading-5 bg-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary sm:text-sm transition-all h-9";

type Props = {
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchInputClassName?: string;
  // tombol aksi massal dan ekspor, di kiri tombol filter
  bulkActions?: ReactNode;
  filter?: ReactNode;
  // tombol di kanan tombol filter (tambah data)
  trailing?: ReactNode;
  placeholder?: string;
};

export default function DataBarangToolbar({ searchValue, onSearchChange, searchInputClassName = SEARCH_INPUT_CLASS, bulkActions, filter, trailing, placeholder = "Cari kode atau nama barang..." }: Props) {
  return (
    <div className="px-6 py-3 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="relative max-w-md w-full">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <Search className="h-4 w-4 text-gray-400" />
        </div>
        <input
          type="text"
          value={searchValue}
          maxLength={100}
          onChange={(e) => onSearchChange(e.target.value)}
          className={searchInputClassName}
          placeholder={placeholder}
        />
      </div>
      <div className="flex flex-wrap items-center gap-1 sm:justify-end">
        {bulkActions}
        {filter}
        {trailing}
      </div>
    </div>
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
