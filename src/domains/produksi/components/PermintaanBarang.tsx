"use client";

import { Button } from "@/components/ui/button";
import { useRef, useState } from 'react';
import { redirect } from 'next/navigation';
import { useCan } from '@/domains/auth/user-context';
import { getMaterialRequest, listMaterialRequests } from '@/domains/inventory/api';
import { REQUEST_STATUS } from '@/domains/inventory/status';
import type { MaterialRequestDetail, MaterialRequestRow } from '@/domains/inventory/types';
import DetailSheet from '@/shared/components/DetailSheet';
import { useDetailParam } from "@/shared/hooks/useDetailParam";
import ScrollableTable, { STICKY_HEAD_CLASS } from '@/shared/components/ScrollableTable';
import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import Pagination from '@/shared/components/Pagination';
import StatusBadge from '@/shared/components/StatusBadge';
import SelectionBanner from '@/shared/components/SelectionBanner';
import { PrintPdfButton } from '@/shared/components/Tombol';
import { useApiData } from '@/shared/lib/use-api-data';
import { useDebouncedValue } from '@/shared/lib/use-debounced-value';
import { useClampPage, usePage } from '@/shared/lib/use-page';
import { useSelection } from '@/shared/lib/use-selection';
import { fetchAllPages } from '@/shared/lib/fetch-all';
import { cetakPermintaanBarang } from '../print-permintaan-barang';
import { PERMINTAAN_BARANG_ENABLED, PERMINTAAN_BARANG_PRINT_ENABLED } from '../features';
import { PIN_TINT, pin, ROW_IGNORE, TABLE, THEAD, TH, TD, TR, TD_EMPTY } from '@/shared/components/table-styles';
import PermintaanBarangForm from './PermintaanBarangForm';
import { formatDate } from '@/shared/lib/format-date';
import PageTitle from '@/shared/components/PageTitle';

const PAGE_SIZE = 20;

export default function PermintaanBarang() {
  if (!PERMINTAAN_BARANG_ENABLED) redirect('/dashboard/produksi');
  return <PermintaanBarangScreen />;
}

function PermintaanBarangScreen() {
  const canView = useCan('material-request.view');
  const canCreate = useCan('material-request.create');
  const canPrint = PERMINTAAN_BARANG_PRINT_ENABLED && canView;
  const [showForm, setShowForm] = useState(false);
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [search, setSearch] = useState('');
  const query = useDebouncedValue(search.trim());
  const [page, setPage] = usePage(query);
  const { data, loading, error, reload } = useApiData(
    () => canView ? listMaterialRequests({ search: query || undefined, page, pageSize: PAGE_SIZE }) : Promise.resolve(null),
    `produksi-material-requests|${canView}|${query}|${page}`,
    'Gagal memuat permintaan barang.',
  );
  useClampPage(page, data?.total ?? 0, PAGE_SIZE, setPage);
  const { detailNo: detailId, show: setDetailId } = useDetailParam();
  const detail = useApiData(
    () => canView && detailId !== null ? getMaterialRequest(detailId) : Promise.resolve(null),
    `produksi-material-request|${canView}|${detailId}`,
    'Gagal memuat detail permintaan barang.',
  );
  const selection = useSelection<MaterialRequestRow>(String(canView));
  const [printing, setPrinting] = useState(false);
  const printingRef = useRef(false);
  const [printNotice, setPrintNotice] = useState<{ error: boolean; text: string } | null>(null);
  const rows = data?.rows ?? [];
  const searchPending = search.trim() !== query;
  const requestLabel = (request: { id: number; spk: string }) => `${request.spk} (#${request.id})`;

  const handlePrint = async () => {
    if (!canPrint || printingRef.current || (selection.size === 0 && (loading || error || searchPending))) return;
    printingRef.current = true;
    setPrinting(true);
    setPrintNotice(null);
    try {
      const chosen = selection.size > 0 ? selection.rows : await fetchAllPages((page, pageSize) => listMaterialRequests({ search: query || undefined, page, pageSize }));
      if (chosen.length === 0) {
        setPrintNotice({ error: false, text: 'Tidak ada permintaan barang untuk dicetak.' });
        return;
      }
      const loaded: MaterialRequestDetail[] = [];
      const failed: string[] = [];
      for (let start = 0; start < chosen.length; start += 4) {
        const group = chosen.slice(start, start + 4);
        const results = await Promise.allSettled(group.map((request) => getMaterialRequest(request.id)));
        results.forEach((result, index) => {
          if (result.status === 'fulfilled') loaded.push(result.value);
          else failed.push(`${requestLabel(group[index])}: ${result.reason instanceof Error ? result.reason.message : 'Gagal memuat detail.'}`);
        });
      }
      if (failed.length > 0) {
        setPrintNotice({ error: true, text: `Cetak dibatalkan; belum ada dialog cetak yang dibuka. Berhasil dimuat (${loaded.length}): ${loaded.map(requestLabel).join(', ') || 'tidak ada'}. Gagal dimuat (${failed.length}): ${failed.join('; ')}. Pilihan tetap tersimpan.` });
        return;
      }
      await cetakPermintaanBarang(loaded);
      setPrintNotice({ error: false, text: `Dialog cetak dibuka untuk ${loaded.length} permintaan: ${loaded.map(requestLabel).join(', ')}.` });
    } catch (err) {
      setPrintNotice({ error: true, text: `Gagal menyiapkan cetak permintaan. ${err instanceof Error ? err.message : ''} Pilihan tetap tersimpan; silakan coba lagi.` });
    } finally {
      printingRef.current = false;
      setPrinting(false);
    }
  };

  const detailIndex = detailId === null ? -1 : rows.findIndex((r) => r.id === detailId);
  const W = canPrint ? [44, 56, 120, 160, 200, 200, 160, 140] : [56, 120, 160, 200, 200, 160, 140];
  const PL = canPrint ? 3 : 2;
  const at = (n: number, cls = '', head = false) => {
    const p = pin(W, n, PL, 0, head);
    return { className: cn(cls, p.className), style: p.style };
  };
  const o = canPrint ? 1 : 0;
  const reveal = selection.size === 0 && 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100';

  return (
    <div className="-m-4 md:-m-6 flex flex-col animate-in fade-in duration-500">
      <PageTitle title="Permintaan barang" description="Permintaan bahan dan barang dari gudang untuk produksi." />
      {notice && <p role="status" className="mx-6 mt-4 p-3 rounded-lg bg-green-50 text-green-700 text-sm">{notice}</p>}
      {actionError && <p role="alert" className="mx-6 mt-4 text-sm text-red-600">{actionError}</p>}
      {!canView ? <div className="m-6 flex flex-wrap items-center justify-between gap-3"><p role="alert" className="text-sm text-gray-600">Anda tidak memiliki izin untuk melihat permintaan barang.</p>{canCreate && <Button type="button" onClick={() => { setNotice(''); setActionError(''); setShowForm(true); }} className="font-semibold">Buat Permintaan</Button>}</div> : (
        <div className="flex flex-col">
          <div className="px-6 py-3 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full max-w-md">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-4 w-4 text-gray-400" />
              </div>
              <input type="search" aria-label="Cari permintaan barang" placeholder="Cari SPK, klien, item produksi, atau group tukang" maxLength={100} value={search} onChange={(event) => setSearch(event.target.value)} className="block w-full pl-10 pr-3 py-1.5 border border-gray-200 rounded-lg leading-5 bg-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary sm:text-sm transition-all h-9" />
            </div>
            <div className="flex items-center gap-1">
              {canPrint && <PrintPdfButton onClick={() => void handlePrint()} disabled={printing || (selection.size === 0 && (loading || !!error || searchPending || rows.length === 0))} label={printing ? 'Menyiapkan cetak...' : 'Cetak'} />}
              {canCreate && <Button type="button" onClick={() => { setNotice(''); setActionError(''); setShowForm(true); }} className="font-semibold">Buat Permintaan</Button>}
            </div>
          </div>
          {canPrint && <SelectionBanner count={selection.size} unit="permintaan" disabled={printing} onClear={() => { selection.clear(); setPrintNotice(null); }} />}
          {canPrint && printNotice && <p role={printNotice.error ? 'alert' : 'status'} className={`mx-6 my-4 p-3 rounded-lg text-sm ${printNotice.error ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-700'}`}>{printNotice.text}</p>}
          {error && <div role="alert" className="px-6 py-3 text-sm text-red-600">{error} <button type="button" onClick={reload} className="underline">Coba lagi</button></div>}
          <ScrollableTable ariaLabel="Tabel permintaan barang" reserve={112}>
            <table className={`${TABLE} whitespace-nowrap`}>
              <thead className={`${STICKY_HEAD_CLASS} ${THEAD}`}><tr>
                {canPrint && <th scope="col" {...at(0, TH, true)}><input type="checkbox" aria-label="Centang semua permintaan di halaman ini" checked={selection.allSelected(rows)} disabled={printing || loading || searchPending || !!error || rows.length === 0} onChange={() => { selection.toggleMany(rows); setPrintNotice(null); }} className="w-4 h-4 accent-primary" /></th>}
                {['No', 'Tanggal', 'SPK', 'Klien', 'Item Produksi', 'Group Tukang', 'Status'].map((label, k) => <th key={label} scope="col" {...at(o + k, TH, true)}>{label}</th>)}
              </tr></thead>
              <tbody>
                {loading ? <tr><td colSpan={canPrint ? 8 : 7} className={TD_EMPTY}>Memuat permintaan barang...</td></tr> : error ? null : !data?.rows.length ? <tr><td colSpan={canPrint ? 8 : 7} className={TD_EMPTY}>Belum ada permintaan barang.</td></tr> : data.rows.map((request, index) => (
                  <tr
                    key={request.id}
                    tabIndex={0}
                    onClick={(e) => { if (!(e.target as Element).closest(ROW_IGNORE)) setDetailId(request.id); }}
                    onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setDetailId(request.id); } }}
                    className={cn(TR, 'group cursor-pointer', request.id === detailId && PIN_TINT)}
                  >
                    {canPrint && <td {...at(0, TD)}><input type="checkbox" aria-label={`Centang permintaan ${request.id} (${request.spk})`} checked={selection.isSelected(request.id)} disabled={printing || searchPending} onChange={() => { selection.toggle(request); setPrintNotice(null); }} className={cn('w-4 h-4 accent-primary', reveal)} /></td>}
                    <td {...at(o, cn(TD, 'text-gray-500'))}>{(page - 1) * PAGE_SIZE + index + 1}</td>
                    <td {...at(o + 1, TD)}>{formatDate(request.requestDate)}</td>
                    <td {...at(o + 2, cn(TD, 'font-semibold text-gray-900'))}>{request.spk}</td>
                    <td {...at(o + 3, cn(TD, 'truncate'))}>{request.clientName}</td>
                    <td {...at(o + 4, cn(TD, 'truncate'))}>{request.productionItem}</td>
                    <td {...at(o + 5, cn(TD, 'truncate'))}>{request.toolGroup}</td>
                    <td {...at(o + 6, TD)}><StatusBadge tone={REQUEST_STATUS[request.status].tone}>{REQUEST_STATUS[request.status].label}</StatusBadge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollableTable>
          <Pagination page={page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onPageChange={setPage} />
        </div>
      )}
      {canView && detailId !== null && (
        <DetailSheet
          open
          onOpenChange={(open) => { if (!open) setDetailId(null); }}
          title="Detail Permintaan Barang"
          subtitle={detail.data ? `${detail.data.spk} · ${detail.data.clientName}` : undefined}
          position={detailIndex >= 0 ? { index: detailIndex, total: rows.length } : undefined}
          onPrev={detailIndex > 0 ? () => setDetailId(rows[detailIndex - 1].id) : undefined}
          onNext={detailIndex >= 0 && detailIndex < rows.length - 1 ? () => setDetailId(rows[detailIndex + 1].id) : undefined}
        >
          {detail.loading ? <p role="status">Memuat detail permintaan...</p> : detail.error ? <p role="alert" className="text-red-600">{detail.error} <button type="button" onClick={detail.reload} className="underline">Coba lagi</button></p> : detail.data && (
            <div className="space-y-5 text-sm text-gray-800">
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  ['Tanggal', formatDate(detail.data.requestDate)], ['SPK', detail.data.spk],
                  ['Klien', detail.data.clientName], ['Item Produksi', detail.data.productionItem],
                  ['Group Tukang', detail.data.toolGroup], ['Status', REQUEST_STATUS[detail.data.status].label],
                ].map(([label, value]) => <div key={label}><dt className="text-gray-500">{label}</dt><dd className="font-medium">{value}</dd></div>)}
              </dl>
              <div className="overflow-x-auto">
                <table className="w-full text-left"><thead className="bg-gray-50"><tr>{['Kode Barang', 'Nama Barang', 'Lokasi', 'Jumlah', 'Satuan'].map((label) => <th key={label} scope="col" className="p-3">{label}</th>)}</tr></thead>
                  <tbody>{detail.data.lines.map((line, index) => <tr key={`${line.itemId}-${index}`} className="border-b border-gray-100"><td className="p-3">{line.itemCode ?? '-'}</td><td className="p-3">{line.itemName}</td><td className="p-3">{line.locationCode ?? '-'}</td><td className="p-3">{line.qty}</td><td className="p-3">{line.unit}</td></tr>)}</tbody>
                </table>
              </div>
              {detail.data.notes && <div><p className="text-gray-500">Catatan</p><p>{detail.data.notes}</p></div>}
            </div>
          )}
        </DetailSheet>
      )}
      {canCreate && showForm && <PermintaanBarangForm onCancel={() => setShowForm(false)} onActionError={setActionError} onSaved={(request) => {
        setShowForm(false);
        setNotice(`Permintaan barang untuk ${request.spk} berhasil diajukan.`);
        setPage(1);
        reload();
      }} />}
    </div>
  );
}
