"use client";

import { useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, usePathname, useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';
import { createStockReconciliation, getStockOpname, listStockOpnameLines, recountStockOpname, reopenStockOpname } from '@/domains/inventory/api';
import type { StockOpnameLine, StockReconciliationDetail } from '@/domains/inventory/types';
import { CancelOpnameModal, diffTone, fmtDiff, fmtJam, fmtQty, fmtRp, opnameScope, opnameStatus, opnameTitle } from './stock-opname-common';
import { useCan, useCanAny } from '@/domains/auth/user-context';
import { ApiError } from '@/shared/lib/api-client';
import { formatDateTime } from '@/shared/lib/format-date';
import { randomId } from '@/shared/lib/random-id';
import { useApiData } from '@/shared/lib/use-api-data';
import { useDebouncedValue } from '@/shared/lib/use-debounced-value';
import { usePageSize } from '@/shared/lib/use-page-size';
import { useClampPage, usePage } from '@/shared/lib/use-page';
import { confirmAction } from '@/shared/components/ConfirmHost';
import DataTable from '@/shared/components/DataTable';
import DetailFields from '@/shared/components/DetailFields';
import FormModal from '@/shared/components/FormModal';
import ListToolbar from '@/shared/components/ListToolbar';
import Modal from '@/shared/components/Modal';
import Pagination from '@/shared/components/Pagination';
import PageTitle from '@/shared/components/PageTitle';
import ScrollableTable from '@/shared/components/ScrollableTable';
import StatCard from '@/shared/components/StatCard';
import { ExportExcellButton } from '@/shared/components/Tombol';
import StatusBadge from '@/shared/components/StatusBadge';
import { FORM_ERROR, INPUT, LABEL } from '@/shared/components/form-styles';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

function Detail({ id, pathname }: { id: number; pathname: string }) {
  const router = useRouter();
  const canOpen = useCan('stock-opname.open');
  const canCount = useCan('stock-opname.create');
  const seesDiff = useCan('stock-reconciliation.create'); // PPIC: BE hanya mengirim stok sistem ke peran ini
  const canApprove = useCan('stock-reconciliation.post') && seesDiff;
  const pageSize = usePageSize();
  const head = useApiData(() => getStockOpname(id), `stock-opname-detail:${id}`, 'Gagal memuat detail stok opname.');
  const [onlyDiff, setOnlyDiff] = useState(true);
  const [searchText, setSearchText] = useState('');
  const search = useDebouncedValue(searchText.trim(), 300);
  const [picked, setPicked] = useState<Set<number>>(() => new Set());
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [approving, setApproving] = useState(false);
  const [done, setDone] = useState<StockReconciliationDetail | null>(null);

  const detail = head.data;
  const reviewing = seesDiff && !!detail && detail.status !== 'CANCELLED';
  const diffMode = reviewing && onlyDiff;
  const filterKey = JSON.stringify([diffMode, search, pageSize]);
  const [page, setPage] = usePage(filterKey);
  const lines = useApiData(
    () => listStockOpnameLines(id, { page, pageSize, search: search || undefined, ...(diffMode ? { state: 'diff' as const, sortBy: 'difference' as const, sortDir: 'desc' as const } : {}) }),
    `stock-opname-lines:${id}|${filterKey}|${page}|${detail?.status}`,
    'Gagal memuat barang.',
  );
  const rows = lines.data?.rows ?? [];
  const total = lines.data?.total ?? 0;
  useClampPage(page, total, pageSize, setPage);

  if (head.loading && !detail) return <p role="status">Memuat detail stok opname...</p>;
  if (!detail) return <p role="alert" className="text-red-600">{head.error || 'Stok opname tidak ditemukan.'}</p>;

  const status = opnameStatus(detail);
  const waiting = detail.status === 'SUBMITTED' && detail.reconciliationId === null;
  const changed = detail.lines.filter((l) => l.difference != null && l.difference !== 0);
  const moved = detail.lines.filter((l) => l.systemQty != null && l.currentStock != null && l.physicalQty != null && l.currentStock !== l.systemQty).length;
  const diffValue = changed.reduce((sum, l) => sum + (l.difference ?? 0) * (l.systemPrice ?? 0), 0);
  const pemutihanBase = pathname.includes('/dashboard/ppic') ? '/dashboard/ppic' : pathname.startsWith('/dashboard/gudang/') ? '/dashboard/gudang' : null;
  const countHref = pathname.startsWith('/dashboard/gudang') ? `${pathname.replace(/\/\d+$/, '')}/isi/${id}` : null;

  const act = async (run: () => Promise<unknown>, failure: string) => {
    if (busy) return;
    setBusy(true);
    setActionError('');
    try { await run(); } catch (err) { setActionError(err instanceof ApiError ? err.message : failure); } finally { setBusy(false); }
  };
  const reload = () => { setPicked(new Set()); head.reload(); };
  const reopen = () => act(async () => {
    if (!(await confirmAction({ title: 'Buka lagi opname ini?', description: 'Gudang bisa menghitung dan mengubah hitungan lagi.', confirmLabel: 'Buka lagi' }))) return;
    await reopenStockOpname(id);
    reload();
  }, 'Gagal membuka lagi opname.');
  const recount = () => act(async () => {
    if (!(await confirmAction({ title: `Hitung ulang ${picked.size} barang?`, description: 'Opname kembali ke Sedang dihitung dan Gudang menghitung barang itu lagi.', confirmLabel: 'Hitung ulang' }))) return;
    await recountStockOpname(id, [...picked]);
    toast.success('Permintaan hitung ulang dikirim.');
    reload();
  }, 'Gagal meminta hitung ulang.');
  const exportExcel = () => act(async () => {
    const XLSX = await import('xlsx');
    const head = ['No', 'Kode Barang', 'Nama Barang', 'Satuan', 'Kategori', 'Lokasi', ...(seesDiff ? ['Jumlah di Sistem'] : []), 'Jumlah Fisik', ...(seesDiff ? ['Selisih'] : []), 'Dihitung oleh', 'Waktu hitung', 'Keterangan'];
    const body = detail.lines.map((l, i) => [i + 1, l.itemCode ?? '-', l.itemName, l.unit, l.category, l.locationCode ?? '-', ...(seesDiff ? [l.systemQty ?? '-'] : []), l.physicalQty ?? '-', ...(seesDiff ? [l.difference ?? '-'] : []), l.countedByName ?? '-', l.countedAt ? formatDateTime(l.countedAt) : '-', l.note ?? '-']);
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([head, ...body]), `Opname ${detail.id}`);
    XLSX.writeFile(book, `Stok_Opname_${detail.id}.xlsx`);
  }, 'Gagal mengekspor data stok opname.');
  const toggle = (itemId: number) => setPicked((prev) => { const next = new Set(prev); if (!next.delete(itemId)) next.add(itemId); return next; });

  const barang = (l: StockOpnameLine) => (
    <div className="flex items-start gap-2 whitespace-normal">
      {waiting && seesDiff && l.physicalQty != null && <input type="checkbox" aria-label={`Pilih ${l.itemName}`} className="mt-1 size-4 accent-primary" checked={picked.has(l.itemId)} onChange={() => toggle(l.itemId)} />}
      <div><span className="block font-medium text-gray-900">{l.itemName}</span><span className="font-mono text-xs text-gray-500">{l.itemCode ?? '-'}</span></div>
    </div>
  );
  const dihitung = (l: StockOpnameLine) => l.countedByName ? `${l.countedByName}, ${fmtJam(l.countedAt)}` : '-';
  const columns = [
    { key: 'barang', label: 'Barang', className: 'sm:min-w-56', render: barang },
    { key: 'lokasi', label: 'Lokasi', render: (l: StockOpnameLine) => l.locationCode ?? '-' },
    ...(seesDiff ? [{ key: 'sistem', label: 'Stok sistem', align: 'right' as const, render: (l: StockOpnameLine) => fmtQty(l.systemQty) }] : []),
    { key: 'fisik', label: 'Fisik', align: 'right' as const, render: (l: StockOpnameLine) => fmtQty(l.physicalQty) },
    ...(seesDiff ? [
      { key: 'selisih', label: 'Selisih', align: 'right' as const, render: (l: StockOpnameLine) => <span className={cn('font-semibold', diffTone(l.difference))}>{fmtDiff(l.difference)}</span> },
      { key: 'nilai', label: 'Nilai selisih', align: 'right' as const, render: (l: StockOpnameLine) => l.difference == null ? '-' : <span className={diffTone(l.difference)}>{fmtRp(l.difference * (l.systemPrice ?? 0))}</span> },
    ] : []),
    { key: 'oleh', label: 'Dihitung oleh', render: dihitung },
    ...(seesDiff ? [{ key: 'gerak', label: 'Transaksi', render: (l: StockOpnameLine) => l.movedSinceCount ? <StatusBadge tone="amber">Ada transaksi setelah dihitung</StatusBadge> : '-' }] : []),
    { key: 'catatan', label: 'Catatan', clamp: true, render: (l: StockOpnameLine) => l.note ?? '-' },
  ];

  return (
    <div className="pb-10">
      <PageTitle title={opnameTitle(detail)} actions={<>
        {detail.status === 'OPEN' && canCount && countHref && <Link href={countHref} className="inline-flex h-9 items-center rounded-lg bg-primary px-3 text-sm font-medium text-white">Lanjut hitung</Link>}
        {waiting && seesDiff && picked.size > 0 && <Button type="button" variant="outline" disabled={busy} onClick={() => void recount()}>Hitung ulang ({picked.size})</Button>}
        {waiting && seesDiff && <Button type="button" variant="outline" disabled={busy} onClick={() => void reopen()}>Buka lagi</Button>}
        {waiting && canApprove && <Button type="button" disabled={busy} onClick={() => setApproving(true)}>Setujui</Button>}
        {canOpen && detail.status !== 'CANCELLED' && detail.reconciliationId === null && <Button type="button" variant="outline" disabled={busy} onClick={() => setCancelling(true)}>Batalkan</Button>}
        {detail.reconciliationId !== null && pemutihanBase && <Link href={`${pemutihanBase}/transaksi/pemutihan-stok/${detail.reconciliationId}`} className="inline-flex h-9 items-center rounded-lg border border-gray-300 px-3 text-sm font-medium text-gray-700">Lihat pemutihan</Link>}
      </>} />
      <div className="px-4 md:px-6">
        {actionError && <p role="alert" className={FORM_ERROR}>{actionError}</p>}
        <DetailFields items={[
          ['Status', <StatusBadge key="s" tone={status.tone}>{status.label}</StatusBadge>],
          ['Cakupan', opnameScope(detail)],
          ['Dibuat oleh', `${detail.createdByName ?? '-'}, ${formatDateTime(detail.createdAt)}`],
          ['Dikirim ke PPIC', detail.submittedAt ? formatDateTime(detail.submittedAt) : '-'],
          ['Catatan', detail.notes],
        ]} />
        {reviewing && (
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Dihitung" value={detail.progress.filled.toLocaleString('id-ID')} />
            <StatCard label="Belum dihitung" value={(detail.progress.total - detail.progress.filled).toLocaleString('id-ID')} />
            <StatCard label="Selisih" value={`${changed.length.toLocaleString('id-ID')} barang`} hint={fmtRp(diffValue)} />
            <StatCard label="Bergerak setelah dihitung" value={moved.toLocaleString('id-ID')} />
          </div>
        )}
      </div>
      <div className="list-card">
        <ListToolbar searchValue={searchText} onSearchChange={setSearchText} placeholder="Cari kode atau nama" searchLabel="Cari barang" actions={<>{reviewing && <Button type="button" variant="outline" size="lg" onClick={() => setOnlyDiff((v) => !v)}>{onlyDiff ? 'Tampilkan semua barang' : 'Hanya selisih'}</Button>}<ExportExcellButton iconOnly onClick={() => void exportExcel()} disabled={busy} /></>} />
        <ScrollableTable ariaLabel="Tabel detail stok opname" reserve={40}>
          <DataTable cards stickyHeader loading={lines.loading && !lines.data} empty={lines.error || (diffMode ? 'Tidak ada selisih.' : 'Tidak ada barang.')} rows={rows} rowKey={(l) => l.itemId} columns={columns} />
        </ScrollableTable>
        <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} unit="barang" />
      </div>

      {approving && <ApproveModal opnameId={id} changed={changed.length} onClose={() => setApproving(false)} onDone={(r) => { setApproving(false); if (r.skipped?.length) setDone(r); else { toast.success('Pemutihan selesai.'); router.push(`/dashboard/ppic/transaksi/pemutihan-stok/${r.id}`); } }} />}
      {done && (
        <Modal title="Pemutihan selesai" onClose={() => router.push(`/dashboard/ppic/transaksi/pemutihan-stok/${done.id}`)} footer={<Button type="button" onClick={() => router.push(`/dashboard/ppic/transaksi/pemutihan-stok/${done.id}`)}>Lihat pemutihan</Button>}>
          <p className="mb-2 text-sm text-gray-700">{done.skipped?.length} barang dilewati karena opname lain punya hitungan yang lebih baru:</p>
          <ul className="list-disc pl-5 text-sm">{done.skipped?.map((s) => <li key={s.itemId}>{s.itemName} <span className="font-mono text-xs text-gray-500">{s.itemCode}</span></li>)}</ul>
        </Modal>
      )}
      {cancelling && <CancelOpnameModal opname={detail} onClose={() => setCancelling(false)} onDone={() => { setCancelling(false); toast.success('Opname dibatalkan.'); reload(); }} />}
    </div>
  );
}

// Satu kunci per percobaan: dipakai ulang saat mengulang dengan isian yang sama, supaya stok tidak dikoreksi dua kali.
function ApproveModal({ opnameId, changed, onClose, onDone }: { opnameId: number; changed: number; onClose: () => void; onDone: (result: StockReconciliationDetail) => void }) {
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const attempt = useRef({ notes: '', key: '' });
  const submit = async () => {
    if (busy) return;
    const text = notes.trim();
    if (!attempt.current.key || attempt.current.notes !== text) attempt.current = { notes: text, key: randomId() };
    setBusy(true);
    setError('');
    try {
      onDone(await createStockReconciliation({ opnameId, notes: text || undefined }, attempt.current.key));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal menyetujui opname.');
      setBusy(false);
    }
  };
  return (
    <FormModal title="Setujui dan putihkan stok?" dirtyValue={notes} onClose={() => { if (!busy) onClose(); }} footer={(close) => <>
      <Button type="button" variant="outline" disabled={busy} onClick={close}>Batal</Button>
      <Button type="button" disabled={busy} onClick={() => void submit()}>{busy ? 'Memproses...' : 'Setujui'}</Button>
    </>}>
      <p className="text-sm text-gray-700">{changed.toLocaleString('id-ID')} barang akan berubah stoknya. Stok dikoreksi sebesar selisih (fisik dikurangi stok sistem saat dihitung). Tindakan ini tidak bisa dibatalkan.</p>
      <label className={`${LABEL} mt-3`}>Catatan (boleh kosong)
        <input type="text" maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} className={`${INPUT} mt-1.5`} />
      </label>
      {error && <p role="alert" className={`${FORM_ERROR} mt-3`}>{error}</p>}
    </FormModal>
  );
}

export default function StockOpnameDetailPage() {
  const { id } = useParams<{ id: string }>();
  const pathname = usePathname() ?? '';
  const backPath = pathname.replace(/\/[^/]+$/, '') || '/dashboard/gudang/transaksi/stock-opname';
  const canView = useCanAny('stock-opname.view', 'report.view', 'item.set-price', 'supplier.create', 'supplier.update');
  const opnameId = Number(id);
  const valid = /^\d+$/.test(id) && Number.isSafeInteger(opnameId) && opnameId > 0;

  return (
    <div className="pb-10">
      <Link href={backPath} className="mb-6 inline-flex items-center gap-2 px-4 text-sm font-medium text-gray-600 hover:text-gray-900 md:px-6"><ArrowLeft className="h-4 w-4" />Kembali ke Stok Opname</Link>
      {!canView ? <p role="alert">Anda tidak punya izin melihat stok opname.</p> : !valid ? <p role="alert">ID stok opname tidak valid.</p> : <Detail key={opnameId} id={opnameId} pathname={pathname} />}
    </div>
  );
}
