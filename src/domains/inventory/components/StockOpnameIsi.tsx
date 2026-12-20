"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { KeyboardEvent } from 'react';
import Link from 'next/link';
import { useParams, usePathname, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowLeft, Camera, Check, ImageOff, MessageSquare } from 'lucide-react';
import { getItemByCode, getStockOpnameHeader, listStockOpnameLines, submitStockOpname } from '@/domains/inventory/api';
import type { StockOpnameLine, StockOpnameLineState } from '@/domains/inventory/types';
import { gudangBasePath } from '../base-path';
import { beepFail, beepOk } from '../beep';
import QrCameraScanner from './QrCameraScanner';
import { ProgressBar, fmtJam, fmtQty, opnameScope, opnameTitle, useOpnameFilterOptions } from './stock-opname-common';
import { qtyText, rowQty, useCountSaver, type Entry } from './opname-count';
import { useAuthUser, useCan } from '@/domains/auth/user-context';
import { parseScanCode, useDisableGlobalScan } from '@/domains/auth/global-scan';
import { useUnsavedChanges } from '@/shared/hooks/useUnsavedChanges';
import { ApiError, fileUrl } from '@/shared/lib/api-client';
import { PHYSICAL_QTY_INPUT, decimalOnlyMax, physicalQtyValid } from '@/shared/lib/input';
import { useApiData } from '@/shared/lib/use-api-data';
import { useDebouncedValue } from '@/shared/lib/use-debounced-value';
import { usePageSize } from '@/shared/lib/use-page-size';
import { useClampPage, usePage } from '@/shared/lib/use-page';
import { confirmAction } from '@/shared/components/ConfirmHost';
import ListToolbar from '@/shared/components/ListToolbar';
import SelectField from '@/shared/components/SelectField';
import Pagination from '@/shared/components/Pagination';
import Modal from '@/shared/components/Modal';
import ScrollableTable, { STICKY_HEAD_CLASS } from '@/shared/components/ScrollableTable';
import { TABLE, TD, TD_EMPTY, THEAD, TR } from '@/shared/components/table-styles';
import { INPUT } from '@/shared/components/form-styles';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

type Tab = StockOpnameLineState | 'all';
const TABS: { key: Tab; label: string }[] = [
  { key: 'uncounted', label: 'Belum dihitung' },
  { key: 'counted', label: 'Sudah' },
  { key: 'recount', label: 'Hitung ulang' },
  { key: 'all', label: 'Semua' },
];

// Satu tata letak per render: tabel dari md ke atas, kartu di bawahnya.
const desktopQuery = '(min-width: 768px)';
const subscribeDesktop = (cb: () => void) => {
  if (typeof window.matchMedia !== 'function') return () => {};
  const mq = window.matchMedia(desktopQuery);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
};
const useIsDesktop = () => useSyncExternalStore(subscribeDesktop, () => typeof window.matchMedia !== 'function' || window.matchMedia(desktopQuery).matches, () => true);

// Data terakhir yang berhasil dimuat.
function useLast<T>(value: T | undefined) {
  const [last, setLast] = useState(value);
  if (value !== undefined && value !== last) setLast(value);
  return value ?? last;
}

type Saver = ReturnType<typeof useCountSaver>;
// camera: kamera terbuka (angka berganti agar kamera dimulai ulang); line: lembar hitung satu barang.
// n berubah tiap hasil scan: kilatan hijau/merah mulai lagi walau barang atau pesannya sama.
type ScanState = { camera?: number; error?: string; line?: StockOpnameLine; outside?: boolean; n?: number };

export default function StockOpnameIsi() {
  const { id } = useParams<{ id: string }>();
  const base = gudangBasePath(usePathname());
  const opnameId = Number(id);
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(opnameId) || opnameId <= 0) return <p role="alert" className="p-6 text-sm text-red-600">ID stok opname tidak valid.</p>;
  return <Isi key={opnameId} opnameId={opnameId} base={base} />;
}

function Isi({ opnameId, base }: { opnameId: number; base: string }) {
  useDisableGlobalScan(); // halaman ini menangani scan sendiri
  const router = useRouter();
  const user = useAuthUser();
  const canCount = useCan('stock-opname.create');
  const desktop = useIsDesktop();
  const pageSize = usePageSize();
  const listPath = `${base}/transaksi/stock-opname`;

  const head = useApiData(() => getStockOpnameHeader(opnameId), `opname-head:${opnameId}`, 'Gagal memuat stok opname.');
  const [progressNow, setProgressNow] = useState<{ filled: number; total: number } | null>(null);
  const [closed, setClosed] = useState('');
  const [tab, setTab] = useState<Tab | null>(null);
  const [searchText, setSearchText] = useState('');
  const search = useDebouncedValue(searchText.trim(), 300);
  const [category, setCategory] = useState('');
  const [rack, setRack] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [finishing, setFinishing] = useState(false);
  const [finishError, setFinishError] = useState('');
  const [scan, setScan] = useState<ScanState | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const focusFirst = useRef(false);
  const lastRefresh = useRef(0);
  const fetchedAt = useRef(0);
  useEffect(() => { lastRefresh.current = Date.now(); }, []);
  const options = useOpnameFilterOptions();

  // Sinyal gudang bisa putus: muat ulang yang gagal tidak mengosongkan layar, data terakhir tetap tampil.
  const header = useLast(head.data);
  const recountCount = header?.progress.recount ?? 0;
  const activeTab: Tab = tab ?? (recountCount > 0 ? 'recount' : 'uncounted');
  const progress = progressNow ?? header?.progress ?? { filled: 0, total: 0 };
  const progressRef = useRef(progress);
  useEffect(() => { progressRef.current = progress; });
  const readOnly = !canCount || closed !== '' || (!!header && header.status !== 'OPEN');

  const filterKey = JSON.stringify([activeTab, search, category, rack, pageSize]);
  const [page, setPage] = usePage(filterKey);
  // Hanya satu halaman yang dimuat; halaman lama tetap tampil selagi yang baru dimuat.
  const lines = useApiData(
    () => { fetchedAt.current = Date.now(); return listStockOpnameLines(opnameId, { page, pageSize, search: search || undefined, category: category || undefined, rack: rack || undefined, state: activeTab === 'all' ? undefined : activeTab }); },
    `opname-lines:${opnameId}|${filterKey}|${page}|${refresh}`,
    'Gagal memuat barang.',
  );
  const shown = useLast(lines.data);
  const rows = shown?.rows ?? [];
  const total = shown?.total ?? 0;
  useClampPage(page, total, pageSize, setPage);

  const reload = () => { lastRefresh.current = Date.now(); setProgressNow(null); head.reload(); setRefresh((n) => n + 1); };
  const saver = useCountSaver({ opnameId, userId: user?.id, onProgress: setProgressNow, onClosed: setClosed, onRefresh: reload });
  const unsavedRef = useRef(saver.unsaved);
  useEffect(() => { unsavedRef.current = saver.unsaved; });
  useUnsavedChanges(saver.unsaved);
  const pruneRef = useRef(saver.prune);
  useEffect(() => { pruneRef.current = saver.prune; });
  useEffect(() => { if (lines.data) pruneRef.current(fetchedAt.current); }, [lines.data]);

  // Tab "Belum dihitung" menyusut setelah disimpan: halaman yang sama kini berisi barang berikutnya, jadi maju satu halaman akan melewatkannya.
  const goPage = async (next: number) => {
    if ((activeTab === 'uncounted' || activeTab === 'recount') && next === page + 1) {
      await saver.flush();
      if (rows.some((r) => saver.get(r.itemId)?.state === 'saved')) { setRefresh((n) => n + 1); return; }
    }
    setPage(next);
  };

  // Kembali ke jendela ini: tampilkan hitungan orang lain, kecuali ada isian saya yang belum selesai.
  useEffect(() => {
    const onFocus = () => { if (navigator.onLine && !unsavedRef.current && Date.now() - lastRefresh.current > 15_000) reload(); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  });

  // Pemindai genggam mengetik langsung: ketikan di luar kolom isian dialihkan ke kolom cari.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey || (e.target as Element | null)?.closest?.('input, textarea, select, [role=dialog]')) return;
      root.current?.querySelector<HTMLInputElement>('[data-scan-search] input')?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // Setelah pindah halaman lewat Enter di barang terakhir, fokus ke barang pertama halaman baru.
  useEffect(() => {
    if (!focusFirst.current || lines.loading) return;
    focusFirst.current = false;
    const first = root.current?.querySelector<HTMLInputElement>('input[data-qty]');
    first?.focus();
    first?.select();
  }, [lines.loading, lines.data]);

  const move = (from: HTMLInputElement, step: 1 | -1) => {
    const inputs = [...(root.current?.querySelectorAll<HTMLInputElement>('input[data-qty]') ?? [])];
    const next = inputs[inputs.indexOf(from) + step];
    if (next) { next.focus(); next.select(); return; }
    if (step === 1 && page * pageSize < total) { focusFirst.current = true; void goPage(page + 1); }
  };

  const onQtyKey = (e: KeyboardEvent<HTMLInputElement>, row: StockOpnameLine) => {
    if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); saver.commit(row.itemId); move(e.currentTarget, 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); saver.commit(row.itemId); move(e.currentTarget, -1); }
  };

  const qtyInput = (row: StockOpnameLine, big = false) => {
    const e = saver.get(row.itemId);
    return (
      <>
        <input
          {...PHYSICAL_QTY_INPUT}
          data-qty=""
          enterKeyHint="next"
          disabled={readOnly}
          aria-label={`Jumlah fisik ${row.itemName}`}
          aria-invalid={e?.state === 'invalid' || undefined}
          value={e ? e.value : qtyText(rowQty(row))}
          onFocus={(ev) => ev.currentTarget.select()}
          onChange={(ev) => saver.edit(row, { value: decimalOnlyMax(ev.target.value, 3) })}
          onBlur={() => saver.commit(row.itemId)}
          onKeyDown={(ev) => onQtyKey(ev, row)}
          className={cn(INPUT, 'text-right', big && 'h-14 text-center text-2xl pointer-coarse:h-14')}
        />
        {e?.state === 'invalid' && <p role="alert" className="mt-1 text-xs text-red-600">{e.error}</p>}
      </>
    );
  };

  const status = (row: StockOpnameLine) => {
    const e = saver.get(row.itemId);
    if (e?.state === 'saving') return <span className="text-gray-500">Menyimpan...</span>;
    if (e?.state === 'saved') return <span className="inline-flex items-center gap-1 font-medium text-green-700"><Check aria-hidden className="check-pop size-3.5" />Tersimpan</span>;
    if (e?.state === 'failed') return <button type="button" onClick={() => saver.commit(row.itemId)} title={e.error} className="font-medium text-red-600 underline underline-offset-2 pointer-coarse:min-h-11">Gagal, coba lagi</button>;
    if (e?.state === 'conflict') return <span className="font-medium text-amber-700">Perlu keputusan</span>;
    if (row.recountRequested) return <span className="text-amber-700">Hitung ulang</span>;
    if (row.physicalQty != null) return <span className="text-gray-500">Dihitung{row.countedByName ? ` ${row.countedByName}` : ''}</span>;
    return <span className="text-gray-400">Belum dihitung</span>;
  };

  const noteButton = (row: StockOpnameLine) => <NoteButton row={row} entry={saver.get(row.itemId)} saver={saver} disabled={readOnly} />;
  const where = (row: StockOpnameLine) => row.locationCode ?? 'Tanpa lokasi';

  const finish = async () => {
    if (finishing) return;
    setFinishing(true);
    setFinishError('');
    try {
      const bad = await saver.flush();
      if (bad.length > 0) {
        setFinishError(`${bad.length} barang belum tersimpan: ${bad.slice(0, 5).map((e) => e.name).join(', ')}${bad.length > 5 ? ', ...' : ''}. Selesaikan dulu.`);
        return;
      }
      const left = progressRef.current.total - progressRef.current.filled;
      if (left > 0 && !(await confirmAction({ title: `${left.toLocaleString('id-ID')} barang belum dihitung dan tidak ikut diputihkan`, description: 'Hitungan dikirim ke PPIC tanpa barang itu. Lanjutkan?', confirmLabel: 'Selesai' }))) return;
      await submitStockOpname(opnameId, left > 0);
      toast.success('Hitungan sudah dikirim ke PPIC.');
      router.push(listPath);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) reload(); // status atau progres berubah oleh orang lain
      setFinishError(err instanceof ApiError ? err.message : 'Gagal menyelesaikan opname.');
    } finally {
      setFinishing(false);
    }
  };

  const openItem = async (code: string, quiet = false) => {
    try {
      const item = await getItemByCode(code);
      const found = await listStockOpnameLines(opnameId, { itemId: item.id, pageSize: 1 });
      const line = found.rows[0] ?? { itemId: item.id, itemCode: item.code ?? null, itemName: item.name, category: item.category, unit: item.unit, physicalQty: null, note: null, countedByName: null, countedAt: null, recountRequested: false, locationCode: null, rackName: null, photo: item.photo ?? null };
      beepOk();
      setSearchText('');
      setScan({ line, outside: found.rows.length === 0, n: Date.now() });
    } catch (err) {
      if (quiet) return; // dari kolom cari: kode tidak dikenal berarti pencarian biasa
      beepFail();
      setScan({ n: Date.now(), error: err instanceof ApiError && err.status === 404 ? `Kode "${code}" tidak dikenal.` : err instanceof ApiError ? err.message : 'Gagal membaca kode.' });
    }
  };

  // Pemindai genggam mengakhiri kode dengan Enter; bila kode dikenal, langsung buka lembar hitung.
  const onSearchKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const input = e.target as HTMLInputElement;
    if (e.key !== 'Enter' || input.tagName !== 'INPUT' || readOnly || !input.value.trim()) return;
    void openItem(parseScanCode(input.value), true);
  };

  const statusLine = saver.saving ? 'Menyimpan...' : saver.attention.length > 0 ? `${saver.attention.length} belum tersimpan` : 'Semua tersimpan';

  if (head.loading && !header) return <p role="status" className="p-6 text-sm text-gray-500">Memuat stok opname...</p>;
  if (!header) return <div className="p-6"><p role="alert" className="text-sm text-red-600">{head.error || 'Stok opname tidak ditemukan.'}</p><Link href={listPath} className="mt-3 inline-block text-sm text-primary underline">Kembali ke daftar</Link></div>;

  const actions = !readOnly && desktop ? (
    <>
      <Button type="button" variant="outline" onClick={() => setScan({ camera: 0 })}><Camera className="size-4" />Pindai</Button>
      <Button type="button" onClick={() => void finish()} disabled={finishing}>{finishing ? 'Memeriksa...' : 'Selesai'}</Button>
    </>
  ) : undefined;

  return (
    <div ref={root} className={cn('flex flex-col', !desktop && 'pb-24')}>
      {/* HP: hanya judul dan progres yang menempel, supaya kotak isian tetap terlihat saat keyboard terbuka. */}
      <div className={desktop ? 'sticky top-0 z-20 border-b border-gray-200 bg-white' : 'contents'}>
        <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-1 bg-white px-4 pt-3', !desktop && 'sticky top-0 z-20 border-b border-gray-200 pb-2')}>
          <Link href={listPath} aria-label="Kembali" className="text-gray-800 hover:opacity-70"><ArrowLeft className="size-5" strokeWidth={2.5} /></Link>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-semibold text-gray-900">{opnameTitle(header)}</h1>
            <p className="truncate text-xs text-gray-500">{opnameScope(header)}</p>
          </div>
          <div className="w-full sm:w-64">
            <p className="flex justify-between text-sm"><span className="font-medium text-gray-900">{progress.filled.toLocaleString('id-ID')} dari {progress.total.toLocaleString('id-ID')}</span><span role="status" className={cn('text-xs', saver.attention.length > 0 ? 'font-medium text-red-600' : 'text-gray-500')}>{statusLine}</span></p>
            <ProgressBar filled={progress.filled} total={progress.total} className="mt-1" />
          </div>
        </div>
        <div data-scan-search="" onKeyDown={onSearchKey} className="bg-white">
          <ListToolbar searchValue={searchText} onSearchChange={setSearchText} placeholder="Cari kode atau nama, atau pindai" searchLabel="Cari barang" actions={actions} className="border-b-0">
            <SelectField aria-label="Kategori" prefix="Kategori" className="h-9 w-auto min-w-28 bg-white" value={category} onValueChange={setCategory} options={[{ value: '', label: 'Semua' }, ...options.categories.map((c) => ({ value: c, label: c }))]} />
            <SelectField aria-label="Rak" prefix="Rak" className="h-9 w-auto min-w-24 bg-white" value={rack} onValueChange={setRack} options={[{ value: '', label: 'Semua' }, ...options.racks.map((r) => ({ value: r, label: r }))]} />
          </ListToolbar>
        </div>
        <div role="tablist" aria-label="Filter hitungan" className="flex gap-1 overflow-x-auto bg-white px-3 pb-2">
          {TABS.filter((t) => t.key !== 'recount' || recountCount > 0).map((t) => (
            <button key={t.key} type="button" role="tab" aria-selected={activeTab === t.key} onClick={() => setTab(t.key)} className={cn('h-9 shrink-0 rounded-lg px-3 text-sm pointer-coarse:h-11', activeTab === t.key ? 'bg-primary-tint font-semibold text-primary' : 'text-gray-600 hover:bg-gray-100')}>{t.label}</button>
          ))}
        </div>
      </div>

      {readOnly && <p role="status" className="mx-4 mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{closed || (!canCount ? 'Anda hanya bisa melihat hitungan ini.' : 'Opname ini sudah tidak dihitung lagi. Anda hanya bisa melihatnya.')}</p>}
      {saver.attention.length > 0 && (
        <div role="alert" className="mx-4 mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm">
          <div className="flex items-center justify-between gap-3">
            <p className="font-medium text-red-700">{saver.attention.length} belum tersimpan</p>
            <Button type="button" size="sm" variant="outline" onClick={saver.retryAll}>Coba lagi</Button>
          </div>
          <ul className="mt-2 space-y-2">
            {saver.attention.map((e) => (
              <li key={e.itemId}><span className="font-medium">{e.name}</span> <span className="text-gray-500">{e.code}</span> · {e.value === '' ? 'dikosongkan' : e.value}
                {e.state === 'conflict' ? <Conflict entry={e} saver={saver} /> : <span className="ml-2 text-red-600">{e.error}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {lines.error && !lines.loading && <p role="alert" className="mx-4 mt-3 flex items-center gap-3 text-sm text-red-600">{lines.error}<Button type="button" size="sm" variant="outline" onClick={lines.reload}>Muat ulang</Button></p>}

      <div className={cn('mt-3', lines.loading && 'opacity-60')} aria-busy={lines.loading}>
        {desktop ? (
          <ScrollableTable ariaLabel="Tabel hitung stok opname" reserve={40}>
            <table className={TABLE}>
              <thead className={`${STICKY_HEAD_CLASS} ${THEAD}`}>
                <tr>{['Lokasi', 'Kode', 'Nama barang', 'Jumlah fisik', 'Catatan', 'Status'].map((l) => <th key={l} scope="col" className={cn('px-4 py-3 text-left', l === 'Jumlah fisik' && 'w-36')}>{l}</th>)}</tr>
              </thead>
              <tbody>
                {rows.flatMap((row) => {
                  const e = saver.get(row.itemId);
                  const main = (
                    <tr key={row.itemId} className={TR}>
                      <td className={cn(TD, 'whitespace-nowrap')}>{where(row)}</td>
                      <td className={cn(TD, 'font-mono text-xs text-gray-600')}>{row.itemCode ?? '-'}</td>
                      <td className={cn(TD, 'whitespace-normal break-words font-medium text-gray-800')}>{row.itemName} <span className="font-normal text-gray-400">({row.unit})</span></td>
                      <td className="w-36 px-4 py-2 align-top">{qtyInput(row)}</td>
                      <td className={cn(TD, 'w-16')}>{noteButton(row)}</td>
                      <td className={cn(TD, 'whitespace-nowrap')}>{status(row)}</td>
                    </tr>
                  );
                  return e?.state === 'conflict' ? [main, <tr key={`${row.itemId}-c`} className="border-b border-gray-100"><td colSpan={6} className="px-4 pb-3"><Conflict entry={e} saver={saver} /></td></tr>] : [main];
                })}
                {!lines.loading && rows.length === 0 && <tr><td colSpan={6} className={TD_EMPTY}>Tidak ada barang untuk filter ini.</td></tr>}
              </tbody>
            </table>
          </ScrollableTable>
        ) : (
          <ul className="space-y-2 px-3">
            {rows.map((row) => {
              const e = saver.get(row.itemId);
              return (
                <li key={row.itemId} className="rounded-xl border border-gray-200 bg-white p-3">
                  <div className="flex gap-3">
                    <Thumb photo={row.photo} className="size-14" />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-gray-900">{row.itemName}</p>
                      <p className="text-xs text-gray-500"><span className="font-mono">{row.itemCode ?? '-'}</span> · {where(row)} · {row.unit}</p>
                    </div>
                  </div>
                  <div className="mt-2 flex items-start gap-2">
                    <div className="flex-1">{qtyInput(row, true)}</div>
                    {noteButton(row)}
                  </div>
                  <p className="mt-1 text-sm">{status(row)}</p>
                  {e?.state === 'conflict' && <Conflict entry={e} saver={saver} />}
                </li>
              );
            })}
            {!lines.loading && rows.length === 0 && <li className="py-10 text-center text-sm italic text-gray-400">Tidak ada barang untuk filter ini.</li>}
          </ul>
        )}
      </div>
      <Pagination page={page} pageSize={pageSize} total={total} onPageChange={(next) => void goPage(next)} unit="barang" />

      {finishError && <p role="alert" className="mx-4 mt-3 text-sm text-red-600">{finishError}</p>}

      {!desktop && !readOnly && (
        <div className="fixed inset-x-0 bottom-0 z-30 flex gap-3 border-t border-gray-200 bg-white p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <Button type="button" size="lg" className="h-12 flex-[2] text-base" onClick={() => setScan({ camera: 0 })}><Camera className="size-5" />Pindai</Button>
          <Button type="button" size="lg" variant="outline" className="h-12 flex-1 text-base" onClick={() => void finish()} disabled={finishing}>{finishing ? 'Memeriksa...' : 'Selesai'}</Button>
        </div>
      )}

      {scan && <ScanModal scan={scan} setScan={setScan} saver={saver} onCode={(code) => void openItem(parseScanCode(code))} />}
    </div>
  );
}

function Thumb({ photo, className }: { photo: StockOpnameLine['photo']; className: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return photo ? <img src={fileUrl(photo.thumb)} alt="" className={cn(className, 'shrink-0 rounded-lg object-cover')} /> : <div className={cn(className, 'flex shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-400')}><ImageOff className="size-5" /></div>;
}

function Conflict({ entry, saver }: { entry: Entry; saver: Saver }) {
  const c = entry.conflict;
  return (
    <div role="alert" className="mt-2 rounded-lg bg-amber-50 p-2 text-sm text-amber-900">
      <p>Sudah dihitung {c?.name ?? 'orang lain'} ({fmtQty(c?.qty)}) pukul {fmtJam(c?.at)}</p>
      <div className="mt-2 flex gap-2">
        <Button type="button" size="sm" onClick={() => saver.replaceMine(entry.itemId)}>Pakai hitungan saya</Button>
        <Button type="button" size="sm" variant="outline" onClick={() => saver.keepTheirs(entry.itemId)}>Biarkan</Button>
      </div>
    </div>
  );
}

function NoteButton({ row, entry, saver, disabled }: { row: StockOpnameLine; entry: Entry | undefined; saver: Saver; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const current = entry ? entry.note : row.note ?? '';
  const empty = (entry ? entry.value : qtyText(rowQty(row))).trim() === '';
  const save = () => { saver.edit(row, { note: draft }); saver.commit(row.itemId); setOpen(false); };
  return (
    <Popover open={open} onOpenChange={(next) => { if (next) setDraft(current); setOpen(next); }}>
      <PopoverTrigger render={<Button type="button" variant="ghost" size="icon" disabled={disabled || empty} aria-label={`Catatan ${row.itemName}`} title={empty ? 'Isi jumlah dulu' : current || 'Tambah catatan'} className={current ? 'text-primary' : 'text-gray-400'} />}>
        <MessageSquare className="size-4" />
      </PopoverTrigger>
      <PopoverContent align="end">
        <input aria-label="Catatan" autoFocus maxLength={255} value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } }} className={INPUT} />
        <Button type="button" size="sm" onClick={save}>Simpan catatan</Button>
      </PopoverContent>
    </Popover>
  );
}

// Kamera, lalu lembar hitung untuk satu barang. "Simpan & pindai lagi" menyimpan di latar dan kembali ke kamera.
function ScanModal({ scan, setScan, saver, onCode }: { scan: ScanState; setScan: (s: ScanState | null) => void; saver: Saver; onCode: (code: string) => void }) {
  const [added, setAdded] = useState(false);
  const [missing, setMissing] = useState(false);
  const { line } = scan;
  const entry = line ? saver.get(line.itemId) : undefined;
  const ask = !!line && !!scan.outside && !added;
  const again = () => {
    if (line) {
      // Tanpa jumlah yang benar barang ini belum terhitung: tetap di lembar ini, jangan diam-diam lanjut.
      const value = entry ? entry.value : qtyText(rowQty(line));
      if (!physicalQtyValid(value)) { setMissing(value.trim() === ''); saver.commit(line.itemId); return; }
      saver.commit(line.itemId);
    }
    setScan({ camera: Date.now() });
  };
  return (
    <Modal
      title={line ? 'Hitung barang' : 'Pindai barang'}
      onClose={() => { if (line) saver.commit(line.itemId); setScan(null); }}
      footer={line && !ask ? <Button type="button" size="lg" onClick={again}>Simpan &amp; pindai lagi</Button> : undefined}
    >
      {!line && (
        <>
          {scan.camera !== undefined && <QrCameraScanner key={scan.camera} onScan={onCode} onFail={(message) => setScan({ error: message })} />}
          {scan.error && <p key={scan.n} role="alert" className="flash-fail rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-700">{scan.error}</p>}
          {scan.camera === undefined && <Button type="button" onClick={() => setScan({ camera: Date.now() })}>Pindai lagi</Button>}
        </>
      )}
      {line && ask && (
        <div>
          <p className="font-medium text-gray-900">{line.itemName}</p>
          <p className="mt-2 text-sm text-gray-700">Barang ini di luar cakupan. Tambahkan?</p>
          <div className="mt-4 flex gap-2"><Button type="button" onClick={() => setAdded(true)}>Tambahkan</Button><Button type="button" variant="outline" onClick={() => setScan({ camera: Date.now() })}>Batal</Button></div>
        </div>
      )}
      {line && !ask && (
        <div className="flex flex-col gap-3">
          <div key={scan.n} className="flash-ok flex gap-3 rounded-lg border border-green-200 p-2">
            <Thumb photo={line.photo ? { thumb: line.photo.display, display: line.photo.display } : null} className="size-20" />
            <div className="min-w-0">
              <p className="flex items-center gap-1 font-semibold text-gray-900"><Check aria-hidden className="size-4 text-green-700" />{line.itemName}</p>
              <p className="text-xs text-gray-500"><span className="font-mono">{line.itemCode ?? '-'}</span> · {line.locationCode ?? 'Tanpa lokasi'} · {line.unit}</p>
            </div>
          </div>
          {rowQty(line) != null && <p className="rounded-lg bg-amber-50 p-2 text-sm text-amber-900">Sudah dihitung: {fmtQty(line.physicalQty)} {line.unit}{line.countedByName ? ` oleh ${line.countedByName}` : ''}{line.countedAt ? ` pukul ${fmtJam(line.countedAt)}` : ''}</p>}
          <input
            {...PHYSICAL_QTY_INPUT}
            autoFocus
            enterKeyHint="done"
            aria-label={`Jumlah fisik ${line.itemName}`}
            value={entry ? entry.value : ''}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => saver.edit(line, { value: decimalOnlyMax(e.target.value, 3) })}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); again(); } }}
            className={cn(INPUT, 'h-16 text-center text-3xl pointer-coarse:h-16')}
          />
          {entry?.state === 'invalid' && <p role="alert" className="text-xs text-red-600">{entry.error}</p>}
          {missing && !entry?.value.trim() && <p role="alert" className="text-xs text-red-600">Isi jumlah dulu. Tulis 0 bila barangnya tidak ada.</p>}
          <input aria-label="Catatan" maxLength={255} placeholder="Catatan (boleh kosong)" value={entry ? entry.note : line.note ?? ''} onChange={(e) => saver.edit(line, { note: e.target.value })} className={INPUT} />
          {entry?.state === 'conflict' && <Conflict entry={entry} saver={saver} />}
        </div>
      )}
    </Modal>
  );
}
