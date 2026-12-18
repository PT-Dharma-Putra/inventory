"use client";

import { Button } from "@/components/ui/button";
import { usePageSize } from '@/shared/lib/use-page-size';
import React, { useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { LazyLineTable } from '@/shared/components/LineTable';
import { redirect } from 'next/navigation';
import { useCan } from '@/domains/auth/user-context';
import { getMaterialRequest, listMaterialRequests } from '@/domains/inventory/api';
import { REQUEST_STATUS } from '@/domains/inventory/status';
import type { MaterialRequestDetail, MaterialRequestRow } from '@/domains/inventory/types';
import DetailSheet from '@/shared/components/DetailSheet';
import { useDetailParam } from "@/shared/hooks/useDetailParam";
import ScrollableTable, { STICKY_HEAD_CLASS } from '@/shared/components/ScrollableTable';
import { cn } from '@/lib/utils';
import SortableTh, { useSort } from '@/shared/components/SortableTh';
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
import { PIN_TINT, PIN_ZEBRA, pin, ROW_IGNORE, TABLE, THEAD, TH, TD, TR, TD_EMPTY } from '@/shared/components/table-styles';
import PermintaanBarangForm from './PermintaanBarangForm';
import { formatDate } from '@/shared/lib/format-date';
import PageTitle from '@/shared/components/PageTitle';
import ListToolbar from '@/shared/components/ListToolbar';


export default function PermintaanBarang() {
  if (!PERMINTAAN_BARANG_ENABLED) redirect('/dashboard/produksi');
  return <PermintaanBarangScreen />;
}

function PermintaanBarangScreen() {
  const pageSize = usePageSize();
  const canView = useCan('material-request.view');
  const canCreate = useCan('material-request.create');
  const canPrint = PERMINTAAN_BARANG_PRINT_ENABLED && canView;
  const [showForm, setShowForm] = useState(false);
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [search, setSearch] = useState('');
  const query = useDebouncedValue(search.trim());
  const { sort, toggle, params: sortParams } = useSort();
  const [page, setPage] = usePage(`${query}|${sort?.by}|${sort?.dir}`);
  const { data, loading, error, reload } = useApiData(
    () => canView ? listMaterialRequests({ search: query || undefined, ...sortParams, page, pageSize: pageSize }) : Promise.resolve(null),
    `produksi-material-requests|${canView}|${query}|${JSON.stringify(sortParams)}|${page}`,
    'Gagal memuat permintaan barang.',
  );
  useClampPage(page, data?.total ?? 0, pageSize, setPage);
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
      const chosen = selection.size > 0 ? selection.rows : await fetchAllPages((page, pageSize) => listMaterialRequests({ search: query || undefined, ...sortParams, page, pageSize }));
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
  // Beku: centang (bila ada), chevron, SPK di kiri; Status di kanan.
  const W = canPrint ? [44, 32, 160, 120, 200, 200, 160, 140] : [32, 160, 120, 200, 200, 160, 140];
  const PL = canPrint ? 3 : 2;
  const [expanded, setExpanded] = useState<Set<number>>(() => new Set());
  const toggleOpen = (id: number, to?: boolean) => setExpanded((prev) => {
    const next = new Set(prev);
    if (to ?? !next.has(id)) next.add(id); else next.delete(id);
    return next;
  });
  const at = (n: number, cls = '', head = false) => {
    const p = pin(W, n, PL, 1, head);
    return { className: cn(cls, p.className), style: p.style };
  };
  const o = canPrint ? 1 : 0;
  const reveal = selection.size === 0 && 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100';

  return (
    <div className="list-card animate-in fade-in duration-500">
      <PageTitle title="Permintaan barang" description="Permintaan bahan dan barang dari gudang untuk produksi."
        actions={canCreate ? <Button type="button" onClick={() => { setNotice(''); setActionError(''); setShowForm(true); }} className="font-semibold">Buat Permintaan</Button> : undefined}
      />
      {notice && <p role="status" className="mx-4 mt-4 p-3 rounded-lg bg-green-50 text-green-700 text-sm">{notice}</p>}
      {actionError && <p role="alert" className="mx-4 mt-4 text-sm text-red-600">{actionError}</p>}
      {!canView ? <p role="alert" className="m-6 text-sm text-gray-600">Anda tidak memiliki izin untuk melihat permintaan barang.</p> : (
        <div className="flex flex-col">
          <ListToolbar
            searchValue={search}
            onSearchChange={setSearch}
            placeholder="Cari SPK, klien, item produksi, atau group tukang"
            searchLabel="Cari permintaan barang"
            actions={canPrint ? <PrintPdfButton onClick={() => void handlePrint()} disabled={printing || (selection.size === 0 && (loading || !!error || searchPending || rows.length === 0))} label={printing ? 'Menyiapkan cetak...' : 'Cetak'} /> : undefined}
          />
          {canPrint && <SelectionBanner count={selection.size} unit="permintaan" disabled={printing} onClear={() => { selection.clear(); setPrintNotice(null); }} />}
          {canPrint && printNotice && <p role={printNotice.error ? 'alert' : 'status'} className={`mx-4 my-4 p-3 rounded-lg text-sm ${printNotice.error ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-700'}`}>{printNotice.text}</p>}
          {error && <div role="alert" className="px-4 py-3 text-sm text-red-600">{error} <button type="button" onClick={reload} className="underline">Coba lagi</button></div>}
          <ScrollableTable ariaLabel="Tabel permintaan barang" reserve={112}>
            <table className={`${TABLE} whitespace-nowrap`}>
              <thead className={`${STICKY_HEAD_CLASS} ${THEAD}`}><tr>
                {canPrint && <th scope="col" {...at(0, TH, true)}><input type="checkbox" aria-label="Centang semua permintaan di halaman ini" checked={selection.allSelected(rows)} disabled={printing || loading || searchPending || !!error || rows.length === 0} onChange={() => { selection.toggleMany(rows); setPrintNotice(null); }} className="w-4 h-4 accent-primary" /></th>}
                <th scope="col" {...at(o, cn(TH, 'px-1'), true)} />
                {([['SPK', 'spk'], ['Tanggal', 'requestDate'], ['Klien', 'clientName'], ['Item Produksi', 'productionItem'], ['Group Tukang', 'toolGroup'], ['Status', 'status']] as const).map(([label, key], k) => <SortableTh key={label} label={label} sortKey={key} sort={sort} onSort={toggle} {...at(o + 1 + k, TH, true)} />)}
              </tr></thead>
              <tbody>
                {loading ? <tr><td colSpan={canPrint ? 8 : 7} className={TD_EMPTY}>Memuat permintaan barang...</td></tr> : error ? null : !data?.rows.length ? <tr><td colSpan={canPrint ? 8 : 7} className={TD_EMPTY}>Belum ada permintaan barang.</td></tr> : data.rows.map((request, index) => {
                  const terbuka = expanded.has(request.id);
                  const warna = request.id === detailId || terbuka || selection.isSelected(request.id) ? PIN_TINT : index % 2 === 1 ? PIN_ZEBRA : undefined;
                  return (
                  <React.Fragment key={request.id}>
                  <tr
                    tabIndex={0}
                    aria-expanded={terbuka}
                    onClick={(e) => { if (!(e.target as Element).closest(ROW_IGNORE)) toggleOpen(request.id); }}
                    onKeyDown={(e) => {
                      if (e.target !== e.currentTarget) return;
                      if (e.key === 'ArrowRight') toggleOpen(request.id, true);
                      else if (e.key === 'ArrowLeft') toggleOpen(request.id, false);
                      else if (e.key === 'Enter' || e.key === ' ') toggleOpen(request.id);
                      else return;
                      e.preventDefault();
                    }}
                    className={cn(TR, 'group cursor-pointer', warna)}
                  >
                    {canPrint && <td {...at(0, TD)}><input type="checkbox" aria-label={`Centang permintaan ${request.id} (${request.spk})`} checked={selection.isSelected(request.id)} disabled={printing || searchPending} onChange={() => { selection.toggle(request); setPrintNotice(null); }} className={cn('w-4 h-4 accent-primary', reveal)} /></td>}
                    <td {...at(o, cn(TD, 'px-1 text-center'))}>
                      <button type="button" onClick={() => toggleOpen(request.id)} aria-expanded={terbuka} aria-label={`${terbuka ? 'Tutup' : 'Buka'} barang ${request.spk}`} className="p-0.5 rounded text-gray-500 hover:text-gray-900 hover:bg-gray-200/60">
                        <ChevronRight className={cn('w-4 h-4 transition-transform', terbuka && 'rotate-90')} />
                      </button>
                    </td>
                    <td {...at(o + 1, TD)}><button type="button" onClick={() => setDetailId(request.id)} aria-label={`Lihat rincian ${request.spk}`} className="text-left font-semibold text-primary hover:underline">{request.spk}</button></td>
                    <td {...at(o + 2, TD)}>{formatDate(request.requestDate)}</td>
                    <td {...at(o + 3, cn(TD, 'truncate'))}>{request.clientName}</td>
                    <td {...at(o + 4, cn(TD, 'truncate'))}>{request.productionItem}</td>
                    <td {...at(o + 5, cn(TD, 'truncate'))}>{request.toolGroup}</td>
                    <td {...at(o + 6, TD)}><StatusBadge tone={REQUEST_STATUS[request.status].tone}>{REQUEST_STATUS[request.status].label}</StatusBadge></td>
                  </tr>
                  {terbuka && (
                    <tr className={cn('border-b border-gray-100', warna)}>
                      <td colSpan={canPrint ? 8 : 7} className="p-0">
                        <div className="py-2 pl-14 pr-6">
                          <LazyLineTable
                            cacheKey={`material-request|${request.id}`}
                            load={async () => (await getMaterialRequest(request.id)).lines}
                            columns={[
                              { label: 'Kode', render: (l) => <span className="font-mono text-xs text-gray-500">{l.itemCode ?? '-'}</span> },
                              { label: 'Barang', render: (l) => l.itemName },
                              { label: 'Lokasi', render: (l) => l.locationCode ?? '-' },
                              { label: 'Jumlah', align: 'right', render: (l) => `${l.qty} ${l.unit}` },
                            ]}
                          />
                        </div>
                      </td>
                    </tr>
                  )}
                  </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </ScrollableTable>
          <Pagination page={page} pageSize={pageSize} total={data?.total ?? 0} onPageChange={setPage} />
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
                <table className="w-full text-left"><thead className={THEAD}><tr>{['Kode Barang', 'Nama Barang', 'Lokasi', 'Jumlah', 'Satuan'].map((label) => <th key={label} scope="col" className="p-3">{label}</th>)}</tr></thead>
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
