import { useSyncExternalStore } from 'react';

export const PAGE_SIZES = [20, 50, 100] as const;
const DEFAULT = 20;
// Satu pilihan untuk semua daftar, diingat per pengguna di localStorage (kunci dibaca dari userId terakhir yang diset).
let userKey = '';
const listeners = new Set<() => void>();
const key = () => `pageSize:${userKey}`;

function read(): number {
  try {
    const n = Number(localStorage.getItem(key()));
    return (PAGE_SIZES as readonly number[]).includes(n) ? n : DEFAULT;
  } catch {
    return DEFAULT;
  }
}

export function setPageSize(size: number) {
  try { localStorage.setItem(key(), String(size)); } catch { /* pilihan tidak tersimpan */ }
  listeners.forEach((l) => l());
}

/** Dipanggil layout setelah sesi diketahui, supaya pilihan ukuran halaman milik pengguna itu. */
export function setPageSizeUser(userId: number | string) {
  userKey = String(userId);
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** Ukuran halaman pilihan pengguna (20, 50, atau 100); berubah lewat Pagination. */
export function usePageSize() {
  return useSyncExternalStore(subscribe, read, () => DEFAULT);
}
