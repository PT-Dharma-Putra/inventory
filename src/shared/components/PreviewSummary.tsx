import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

// Struktur preview-sebelum-simpan: judul bagian + kotak ringkasan bergaris tipis.
export function PreviewSection({ title, count, children }: { title: string; count?: number | string; children: ReactNode }) {
  return (
    <section className="mb-5">
      <h3 className="mb-2 text-sm font-semibold text-gray-900">
        {title}{count !== undefined && <span className="ml-1.5 font-normal text-gray-500">({count})</span>}
      </h3>
      {children}
    </section>
  );
}

export type PreviewField = { label: string; value: ReactNode; full?: boolean };

function LongValue({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const long = typeof children === 'string' && (children.length > 160 || children.split('\n').length > 3);
  return (
    <>
      <span className={cn('block whitespace-pre-wrap', long && !open && 'line-clamp-3')}>{children}</span>
      {long && (
        <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={() => setOpen((v) => !v)}>
          {open ? 'Ringkas' : 'Lihat semua'}
        </Button>
      )}
    </>
  );
}

export function PreviewFields({ items, columns = 2 }: { items: PreviewField[]; columns?: 1 | 2 }) {
  const two = columns === 2;
  return (
    <dl className={cn('grid grid-cols-1 overflow-hidden rounded-lg border border-gray-200 bg-white', two && 'sm:grid-cols-2')}>
      {items.map((item, i) => {
        const last = i === items.length - 1;
        // Baris terakhir tanpa garis bawah; di sm+ baris terakhir dua kolom (item genap-ganjil) juga.
        const lastRowSm = !two ? last : item.full ? last : last || (i === items.length - 2 && !items[i + 1].full && i % 2 === 0);
        return (
          <div key={item.label}
            className={cn('border-gray-100 px-4 py-2.5',
              !last && 'border-b',
              two && (!lastRowSm ? 'sm:border-b' : 'sm:border-b-0'),
              two && (item.full ? 'sm:col-span-2' : i % 2 === 0 && !last && 'sm:border-r'))}>
            <dt className="text-xs text-gray-500">{item.label}</dt>
            <dd className="mt-0.5 break-words text-sm font-medium text-gray-900">
              {item.full || !two ? <LongValue>{item.value}</LongValue> : item.value}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
