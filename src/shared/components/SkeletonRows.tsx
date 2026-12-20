import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { CARD, TD } from './table-styles';

// Baris placeholder abu-abu untuk tabel manual saat pemuatan pertama. Teks `label` tetap ada untuk pembaca layar (role="status", sr-only), dengan kata yang sama seperti sebelumnya.
// `cards`: tabel memakai mode kartu (CARD) di bawah sm.
export default function SkeletonRows({ cols, label, rows = 5, cards = false }: { cols: number; label: string; rows?: number; cards?: boolean }) {
  return (
    <>
      {Array.from({ length: rows }, (_, r) => (
        <tr key={r} className={cn('border-b border-gray-100', cards && CARD.tr)}>
          {Array.from({ length: cols }, (_, c) => (
            <td key={c} className={cn(TD, cards && (c < 3 ? CARD.td : CARD.hide))}>
              {r === 0 && c === 0 && <span role="status" className="sr-only">{label}</span>}
              <Skeleton aria-hidden className="h-4 w-3/4" />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}
