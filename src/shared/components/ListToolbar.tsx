import type { ReactNode } from 'react';
import { Search, X } from 'lucide-react';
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
  /** Pilihan baris: saat count > 0, toolbar diganti bar pilihan ("N dipilih", tombol hapus pilihan, lalu `actions`). */
  selection?: { count: number; onClear: () => void; actions: ReactNode };
  className?: string;
};

// Baris toolbar halaman daftar, melebar penuh: cari di kiri, filter, lalu aksi di kanan.
export default function ListToolbar({ searchValue = '', onSearchChange, placeholder = 'Cari', searchLabel, children, actions, selection, className }: Props) {
  const wrap = cn('flex flex-wrap items-center gap-2 px-6 py-2 border-b border-gray-100 lg:flex-nowrap', className);
  if (selection && selection.count > 0) {
    return (
      <div role="status" className={cn(wrap, 'bg-primary-tint')}>
        <span className="text-sm font-medium text-gray-900">{selection.count.toLocaleString('id-ID')} dipilih</span>
        <button type="button" onClick={selection.onClear} aria-label="Hapus pilihan" title="Hapus pilihan" className="inline-flex size-9 items-center justify-center rounded-lg text-gray-600 hover:bg-white/70">
          <X className="size-4" />
        </button>
        {selection.actions}
      </div>
    );
  }
  return (
    <div className={wrap}>
      {onSearchChange && (
        <div className="relative w-full sm:w-64 shrink-0">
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
      {actions && <div className="ml-auto flex shrink-0 flex-wrap items-center gap-2 lg:flex-nowrap">{actions}</div>}
    </div>
  );
}
