"use client";

import { syncScrollEdges } from './table-styles';
import ColumnPrefs from './ColumnPrefs';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

// Header sticky dipasang di <thead> tiap layar, bersama class ini dan background opaque.
export const STICKY_HEAD_CLASS = 'sticky top-0 z-10';

// Ruang di bawah tabel untuk footer dan jarak; sisanya dipakai area scroll.
const BOTTOM_RESERVE_PX = 96;
const MIN_HEIGHT_PX = 320;
// Bantalan halaman di bawah kotak daftar (padding konten + garis kotak).
const FRAME_PX = 28;
// Dipakai sebelum posisi tabel terukur (render pertama), lalu diganti angka hasil ukur.
const FALLBACK_MAX_HEIGHT = 'calc(100dvh - 20rem)';

type Props = {
  children: ReactNode;
  className?: string;
  ariaLabel?: string;
  // Ruang (px) di bawah tabel untuk footer dan jarak; default untuk halaman berkartu.
  reserve?: number;
  // Aktifkan pilih kolom dan tarik lebar kolom (lihat ColumnPrefs); pasangkan dengan `tableId` pada toolbar.
  tableId?: string;
};

// Area scroll untuk tabel panjang: header sticky, tinggi mengikuti sisa layar user
// (diukur dari posisi tabel saat ini), supaya baris yang muat sebanyak mungkin
// tanpa mendorong footer keluar layar. Tabel berkartu (data-cards) di HP ikut gulir halaman, tanpa kotak gulir sendiri.
export default function ScrollableTable({ children, className = '', ariaLabel, reserve = BOTTOM_RESERVE_PX, tableId }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [maxHeight, setMaxHeight] = useState(FALLBACK_MAX_HEIGHT);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const compute = () => {
      const top = Math.max(0, el.getBoundingClientRect().top);
      const available = window.innerHeight - top - reserve - FRAME_PX;
      setMaxHeight(`${Math.max(MIN_HEIGHT_PX, available)}px`);
    };

    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => { compute(); syncScrollEdges(el); });
    };

    compute();
    syncScrollEdges(el);
    // Ukur ulang saat layar berubah atau tata letak di atas tabel berubah
    // (misal panel filter dibuka/ditutup).
    window.addEventListener('resize', measure);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(document.body);
    if (el.firstElementChild) observer?.observe(el.firstElementChild);
    // Baris yang dimuat setelahnya bisa melebarkan tabel tanpa mengubah ukuran elemen yang diamati.
    const mutations = typeof MutationObserver === 'undefined' ? null : new MutationObserver(measure);
    mutations?.observe(el, { childList: true, subtree: true });

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', measure);
      observer?.disconnect();
      mutations?.disconnect();
    };
  }, [reserve]);

  return (
    <div
      ref={ref}
      data-scroll-table
      onScroll={(e) => syncScrollEdges(e.currentTarget)}
      role="region"
      aria-label={ariaLabel}
      tabIndex={0}
      className={`overflow-auto max-h-[var(--table-max-h)] print:max-h-none print:overflow-visible max-sm:has-[[data-cards]]:max-h-none max-sm:has-[[data-cards]]:overflow-visible ${className}`}
      style={{ '--table-max-h': maxHeight } as CSSProperties}
    >
      {children}
      {tableId && <ColumnPrefs tableId={tableId} rootRef={ref} />}
    </div>
  );
}
