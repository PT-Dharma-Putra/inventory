"use client";

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { useApiData } from '@/shared/lib/use-api-data';
import { TABLE, TD_COMPACT, TH } from './table-styles';

export type LineColumn<L> = { label: string; render: (line: L, index: number) => ReactNode; align?: 'left' | 'right' | 'center' };

const ALIGN = { left: 'text-left', right: 'text-right tabular-nums', center: 'text-center' };

// Sub tabel ringkas untuk baris isi dokumen di dalam baris yang dibuka (DataTable `expand`).
export function LineTable<L>({ lines, columns }: { lines: L[]; columns: LineColumn<L>[] }) {
  return (
    <table className={cn(TABLE, 'whitespace-nowrap')}>
      <thead>
        <tr>{columns.map((c) => <th key={c.label} scope="col" className={cn(TH, 'h-8 px-3', ALIGN[c.align ?? 'left'])}>{c.label}</th>)}</tr>
      </thead>
      <tbody>
        {lines.map((line, i) => (
          <tr key={i} className="border-t border-gray-100">
            {columns.map((c) => <td key={c.label} className={cn(TD_COMPACT, ALIGN[c.align ?? 'left'])}>{c.render(line, i)}</td>)}
          </tr>
        ))}
        {lines.length === 0 && <tr><td colSpan={columns.length} className={cn(TD_COMPACT, 'text-gray-400 italic')}>Tidak ada baris.</td></tr>}
      </tbody>
    </table>
  );
}

// Baris isi yang dimuat saat baris dibuka lewat fungsi detail yang sudah ada; hasilnya di-cache per `cacheKey`.
export function LazyLineTable<L>({ cacheKey, load, columns }: { cacheKey: string; load: () => Promise<L[]>; columns: LineColumn<L>[] }) {
  const { data, loading, error } = useApiData(load, `lines|${cacheKey}`, 'Gagal memuat rincian.', 5 * 60_000);
  if (error) return <p role="alert" className="py-1 text-sm text-red-600">{error}</p>;
  if (loading || !data) return <p role="status" className="py-1 text-sm text-gray-500">Memuat rincian...</p>;
  return <LineTable lines={data} columns={columns} />;
}
