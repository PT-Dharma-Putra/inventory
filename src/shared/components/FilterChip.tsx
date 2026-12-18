import { X } from 'lucide-react';

// Filter aktif yang datang dari URL (tautan dashboard): label dan ✕ untuk menghapusnya.
export default function FilterChip({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <button type="button" onClick={onClear} aria-label={`Hapus filter ${label}`} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary-tint px-3 text-sm font-medium text-primary">
      {label} <X className="size-3.5" />
    </button>
  );
}
