"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { saveStockOpnameLines } from '@/domains/inventory/api';
import type { SaveStockOpnameLine, StockOpnameLine } from '@/domains/inventory/types';
import { ApiError } from '@/shared/lib/api-client';
import { physicalQtyValid } from '@/shared/lib/input';
import { randomId } from '@/shared/lib/random-id';

export type SaveState = 'saving' | 'saved' | 'failed' | 'invalid' | 'conflict';

export type Entry = {
  itemId: number;
  name: string;
  code: string | null;
  value: string;
  note: string;
  // What the server holds, as far as we know. Undefined after a restore from localStorage: always send.
  base?: { qty: number | null; note: string };
  state?: SaveState;
  error?: string;
  // One id per count; kept while the same value is retried, dropped after a success.
  countId?: string;
  tried?: number | null;
  sent?: string;
  conflict?: { name: string | null; qty: number | null; at: string | null };
  replace?: boolean;
  busy?: boolean;
  again?: boolean;
  savedAt?: number;
};

const parse = (value: string) => (value.trim() === '' ? null : Number(value.replace(',', '.')));
// Barang yang diminta hitung ulang tampil kosong: angka lama tidak mengarahkan, dan angka yang sama tetap terkirim.
export const rowQty = (row: Pick<StockOpnameLine, 'physicalQty' | 'recountRequested'>) => (row.recountRequested ? null : row.physicalQty);
export const qtyText = (qty: number | null | undefined) => (qty == null ? '' : String(qty).replace('.', ','));

type Options = {
  opnameId: number;
  userId: number | undefined;
  onProgress: (p: { filled: number; total: number }) => void;
  // The BE refused because the opname is no longer OPEN.
  onClosed: (message: string) => void;
  onRefresh: () => void;
};

// Autosave per item: saves of one item run one after another (the latest value wins), different items run in parallel.
// Entries that are not saved yet are mirrored to localStorage so a reload does not lose them.
function restore(storeKey: string) {
  const map = new Map<number, Entry>();
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(storeKey) ?? '[]');
    if (!Array.isArray(raw)) return map;
    for (const r of raw as Partial<Entry>[]) {
      if (typeof r?.itemId !== 'number' || typeof r.value !== 'string') continue;
      map.set(r.itemId, { itemId: r.itemId, name: String(r.name ?? ''), code: r.code ?? null, value: r.value, note: typeof r.note === 'string' ? r.note : '', countId: r.countId, tried: r.tried, state: 'failed', error: 'Belum tersimpan.' });
    }
  } catch {
    try { localStorage.removeItem(storeKey); } catch { /* diabaikan */ }
  }
  return map;
}

export function useCountSaver({ opnameId, userId, onProgress, onClosed, onRefresh }: Options) {
  const storeKey = `opname-count:${userId ?? 0}:${opnameId}`;
  const [entries] = useState(() => restore(storeKey));
  const [, setTick] = useState(0);
  const opts = useRef({ onProgress, onClosed, onRefresh });
  useEffect(() => { opts.current = { onProgress, onClosed, onRefresh }; });

  const bump = useCallback(() => {
    setTick((n) => n + 1);
    try {
      const open = [...entries.values()].filter((e) => e.state !== 'saved' && e.state !== 'conflict');
      if (open.length === 0) localStorage.removeItem(storeKey);
      else localStorage.setItem(storeKey, JSON.stringify(open.map((e) => ({ itemId: e.itemId, name: e.name, code: e.code, value: e.value, note: e.note, countId: e.countId, tried: e.tried }))));
    } catch { /* penyimpanan penuh atau diblokir: simpan di memori saja */ }
  }, [storeKey, entries]);

  const run = async (itemId: number): Promise<void> => {
    const e = entries.get(itemId);
    if (!e) return;
    if (e.busy) { e.again = true; return; }
    const text = e.value.trim();
    if (text !== '' && !physicalQtyValid(text)) {
      e.state = 'invalid';
      e.error = 'Jumlah harus 0 sampai 1.000.000, maksimal 3 angka di belakang koma.';
      bump();
      return;
    }
    const qty = parse(e.value);
    const note = e.note.trim();
    const qtyChanged = !e.base || qty !== e.base.qty;
    const noteChanged = !e.base ? note !== '' : note !== e.base.note;
    // Kolom kosong yang tidak diubah tidak mengirim apa pun.
    if (!(qtyChanged || noteChanged || e.replace) || (qty === null && e.base?.qty === null)) {
      if (e.state !== 'saved' && e.state !== 'saving') entries.delete(itemId);
      bump();
      return;
    }
    const line: SaveStockOpnameLine = { itemId, physicalQty: qty };
    if (qtyChanged && qty !== null) {
      if (!e.countId || e.tried !== qty) { e.countId = randomId(); e.tried = qty; }
      line.countId = e.countId;
    }
    if (noteChanged) line.note = note || null;
    if (e.replace) line.replace = true;
    e.busy = true; e.again = false; e.state = 'saving'; e.error = undefined; e.sent = e.value;
    bump();
    try {
      const res = await saveStockOpnameLines(opnameId, [line]);
      const conflict = res.conflicts.find((c) => c.itemId === itemId);
      if (conflict) {
        e.state = 'conflict';
        e.conflict = { name: conflict.countedByName, qty: conflict.physicalQty, at: conflict.countedAt };
        e.replace = false;
      } else {
        e.base = { qty, note: noteChanged ? note : e.base?.note ?? note };
        e.countId = undefined; e.tried = undefined; e.replace = false; e.conflict = undefined;
        e.state = e.value === e.sent ? 'saved' : undefined;
        e.savedAt = Date.now();
      }
      opts.current.onProgress(res.progress);
    } catch (err) {
      e.state = 'failed';
      e.error = err instanceof ApiError ? err.message : 'Tidak ada koneksi.';
      if (err instanceof ApiError && err.status === 409) opts.current.onClosed(err.message);
    } finally {
      e.busy = false;
      bump();
      if (e.again) void run(itemId);
    }
  };

  const retryAll = () => {
    for (const e of entries.values()) if (e.state === 'failed') void run(e.itemId);
  };
  const latest = useRef(retryAll);
  useEffect(() => { latest.current = retryAll; });
  // Whatever a reload left behind is tried again once, and failed saves are retried when the network returns.
  useEffect(() => {
    const retry = () => latest.current();
    if (navigator.onLine) retry();
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, []);

  const edit = (row: Pick<StockOpnameLine, 'itemId' | 'itemName' | 'itemCode' | 'physicalQty' | 'recountRequested' | 'note'>, patch: { value?: string; note?: string }) => {
    const e = entries.get(row.itemId) ?? { itemId: row.itemId, name: row.itemName, code: row.itemCode, value: qtyText(rowQty(row)), note: row.note ?? '', base: { qty: rowQty(row), note: row.note ?? '' } };
    Object.assign(e, patch);
    if (e.state !== 'saving') e.state = undefined;
    entries.set(row.itemId, e);
    bump();
  };

  const all = [...entries.values()];
  return {
    get: (itemId: number) => entries.get(itemId),
    edit,
    commit: (itemId: number) => void run(itemId),
    replaceMine: (itemId: number) => { const e = entries.get(itemId); if (e) { e.replace = true; void run(itemId); } },
    keepTheirs: (itemId: number) => { entries.delete(itemId); bump(); opts.current.onRefresh(); },
    retryAll,
    // Data server yang diminta setelah simpanan selesai sudah memuatnya; isian lokal dilepas supaya hitungan terbaru orang lain terlihat.
    prune: (since: number) => {
      for (const e of entries.values()) if (e.state === 'saved' && !e.busy && (e.savedAt ?? 0) < since) entries.delete(e.itemId);
      bump();
    },
    // Ada isian yang belum sampai ke server (dipakai untuk peringatan keluar halaman).
    unsaved: all.some((e) => e.state !== 'saved'),
    saving: all.some((e) => e.state === 'saving'),
    attention: all.filter((e) => e.state === 'failed' || e.state === 'invalid' || e.state === 'conflict'),
    // Kirim isian yang belum dikirim, tunggu semua simpanan selesai, lalu kembalikan yang masih gagal.
    async flush() {
      for (const e of entries.values()) if (!e.state) void run(e.itemId);
      while ([...entries.values()].some((e) => e.busy)) await new Promise((r) => setTimeout(r, 30));
      return [...entries.values()].filter((e) => e.state === 'failed' || e.state === 'invalid' || e.state === 'conflict');
    },
  };
}
