import { cn } from '@/lib/utils';

// Filter ya/tidak di area filter toolbar: tombol bergaya filter lain, `aria-pressed` saat aktif.
export default function YesNoFilter({ label, pressed, onChange }: { label: string; pressed: boolean; onChange: (pressed: boolean) => void }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={() => onChange(!pressed)}
      className={cn(
        'inline-flex h-9 shrink-0 items-center rounded-lg border px-3 text-sm font-medium transition-colors',
        pressed ? 'border-primary bg-primary-tint text-primary' : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50',
      )}
    >
      {label}
    </button>
  );
}
