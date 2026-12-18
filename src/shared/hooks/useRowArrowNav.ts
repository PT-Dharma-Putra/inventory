import { useEffect } from 'react';

// Panah atas/bawah memindahkan fokus antar baris tabel yang bisa difokus (<tr tabindex>), di semua tabel.
// Home/End ke baris pertama/terakhir. Hanya saat fokus ada di baris itu sendiri, bukan di input di dalamnya.
export function useRowArrowNav() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const row = e.target as HTMLElement;
      if (row.tagName !== 'TR' || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
      const rows = Array.from(row.parentElement?.querySelectorAll<HTMLElement>(':scope > tr[tabindex]') ?? []);
      const i = rows.indexOf(row);
      const next = e.key === 'Home' ? rows[0] : e.key === 'End' ? rows.at(-1) : rows[i + (e.key === 'ArrowDown' ? 1 : -1)];
      if (!next) return;
      e.preventDefault();
      next.focus();
      next.scrollIntoView({ block: 'nearest' });
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
}
