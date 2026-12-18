import { useSyncExternalStore } from 'react';

// Kolom tabel pilihan pengguna: yang disembunyikan (`cols:`) dan lebar hasil tarik (`colw:`), per pengguna dan per tabel, di localStorage.
export type ColMeta = { label: string; locked: boolean };
type State = { hidden: string[]; widths: Record<string, number>; cols: ColMeta[] };

const EMPTY: State = { hidden: [], widths: {}, cols: [] };
export const MIN_COL_WIDTH = 64;
let userKey = '';
const listeners = new Set<() => void>();
const cache = new Map<string, State>();

const storeKey = (kind: 'cols' | 'colw', id: string) => `${kind}:${userKey}:${id}`;
const read = <T,>(key: string, fallback: T): T => {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback; } catch { return fallback; }
};
const write = (key: string, value: unknown, empty: boolean) => {
  try { if (empty) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value)); } catch { /* pilihan tidak tersimpan */ }
};

function load(id: string): State {
  const ck = `${userKey}|${id}`;
  let s = cache.get(ck);
  if (!s) { s = { hidden: read(storeKey('cols', id), []), widths: read(storeKey('colw', id), {}), cols: [] }; cache.set(ck, s); }
  return s;
}

function update(id: string, patch: Partial<State>) {
  const next = { ...load(id), ...patch };
  cache.set(`${userKey}|${id}`, next);
  if (patch.hidden) write(storeKey('cols', id), next.hidden, next.hidden.length === 0);
  if (patch.widths) write(storeKey('colw', id), next.widths, Object.keys(next.widths).length === 0);
  listeners.forEach((l) => l());
}

/** Dipanggil layout setelah sesi diketahui, supaya pilihan kolom milik pengguna itu. */
export function setTablePrefsUser(userId: number | string) {
  userKey = String(userId);
  listeners.forEach((l) => l());
}

export const tablePrefs = {
  /** Tabel melaporkan kolomnya (dibaca dari header) supaya toolbar bisa menampilkan daftarnya. */
  register(id: string, cols: ColMeta[]) {
    if (JSON.stringify(load(id).cols) !== JSON.stringify(cols)) update(id, { cols });
  },
  setHidden(id: string, label: string, hide: boolean) {
    const rest = load(id).hidden.filter((h) => h !== label);
    update(id, { hidden: hide ? [...rest, label] : rest });
  },
  showAll: (id: string) => update(id, { hidden: [] }),
  setWidth(id: string, label: string, width: number) {
    update(id, { widths: { ...load(id).widths, [label]: Math.max(MIN_COL_WIDTH, Math.round(width)) } });
  },
  resetWidth(id: string, label: string) {
    const { [label]: _, ...rest } = load(id).widths;
    update(id, { widths: rest });
  },
};

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export function useTablePrefs(id: string): State {
  return useSyncExternalStore(subscribe, () => load(id), () => EMPTY);
}
