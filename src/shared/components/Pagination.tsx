"use client";

import React from 'react';
import { PAGE_SIZES, setPageSize } from '@/shared/lib/use-page-size';

interface Props {
  page: number;
  /** Ukuran halaman yang dipakai untuk memanggil API; ambil dari `usePageSize()`. */
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  /** Satuan hitung total bila beda dari baris tabel (mis. "transaksi" saat tabel menampilkan baris barang). */
  unit?: string;
  className?: string;
}

const btn = 'h-8 min-w-8 pointer-coarse:h-11 pointer-coarse:min-w-11 rounded-md border px-2 text-sm font-medium transition-colors';

// Footer seragam di dalam kotak daftar: "Menampilkan 1–20 dari 56", ukuran halaman (diingat per pengguna), dan tombol halaman.
export default function Pagination({ page, pageSize, total, onPageChange, unit, className = '' }: Props) {
  const lastPage = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  const pages = Array.from(new Set([1, page - 1, page, page + 1, lastPage])).filter((p) => p >= 1 && p <= lastPage).sort((a, b) => a - b);
  const num = (n: number) => n.toLocaleString('id-ID');

  return (
    <div className={`flex flex-col items-center justify-between gap-3 border-t border-gray-200 px-4 py-2.5 text-sm text-gray-500 sm:flex-row print:hidden ${className}`}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span>Menampilkan <span className="font-medium text-gray-900">{num(from)}–{num(to)}</span> dari <span className="font-medium text-gray-900">{num(total)}</span>{unit && ` ${unit}`}</span>
        <label className="flex items-center gap-1.5">
          Per halaman
          <select
            aria-label="Baris per halaman"
            value={pageSize}
            onChange={(e) => { setPageSize(Number(e.target.value)); onPageChange(1); }}
            className="h-8 pointer-coarse:h-11 rounded-md border border-gray-200 bg-white px-1.5 text-base md:text-sm text-gray-700"
          >
            {[...new Set([...PAGE_SIZES, pageSize])].sort((a, b) => a - b).map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
      </div>
      <nav aria-label="Halaman" className="flex flex-wrap items-center gap-1">
        <button type="button" disabled={page <= 1} onClick={() => onPageChange(page - 1)} className={`${btn} border-gray-200 text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:text-gray-300`}>
          Sebelumnya
        </button>
        {pages.map((p, i) => (
          <React.Fragment key={p}>
            {i > 0 && p - pages[i - 1] > 1 && <span className="px-1 text-gray-400">...</span>}
            <button
              type="button"
              aria-current={p === page ? 'page' : undefined}
              onClick={() => onPageChange(p)}
              className={`${btn} ${p === page ? 'border-primary bg-primary text-primary-foreground' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}
            >
              {p}
            </button>
          </React.Fragment>
        ))}
        <button type="button" disabled={page >= lastPage} onClick={() => onPageChange(page + 1)} className={`${btn} border-gray-200 text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:text-gray-300`}>
          Selanjutnya
        </button>
      </nav>
    </div>
  );
}
