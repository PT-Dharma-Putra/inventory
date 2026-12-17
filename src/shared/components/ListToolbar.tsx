import type { ReactNode } from 'react';
import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';

const SEARCH_INPUT = 'block h-9 w-full rounded-lg border border-gray-200 bg-white py-1.5 pl-10 pr-3 leading-5 placeholder-gray-400 transition-all focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 sm:text-sm';

type Props = {
  /** Kolom cari tampil bila `onSearchChange` diisi. */
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  placeholder?: string;
  /** Label aksesibilitas kolom cari. */
  searchLabel?: string;
  /** Filter inline di samping kolom cari. */
  children?: ReactNode;
  /** Tombol di kanan (ekspor, filter, tambah data). */
  actions?: ReactNode;
  className?: string;
};

// Baris toolbar halaman daftar, melebar penuh: cari di kiri, filter, lalu aksi di kanan.
export default function ListToolbar({ searchValue = '', onSearchChange, placeholder = 'Cari', searchLabel, children, actions, className }: Props) {
  return (
    <div className={cn('flex flex-wrap items-center gap-2 px-6 py-3 border-b border-gray-100', className)}>
      {onSearchChange && (
        <div className="relative w-full max-w-md">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
            <Search className="h-4 w-4 text-gray-400" />
          </div>
          <input
            type="text"
            value={searchValue}
            maxLength={100}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={placeholder}
            aria-label={searchLabel}
            className={SEARCH_INPUT}
          />
        </div>
      )}
      {children}
      {actions && <div className="ml-auto flex flex-wrap items-center gap-1">{actions}</div>}
    </div>
  );
}
