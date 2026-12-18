"use client";

import React, { useRef, useState } from 'react';
import { useUrlFilter } from '@/shared/hooks/useUrlFilter';
import FilterChip from '@/shared/components/FilterChip';
import { usePageSize } from '@/shared/lib/use-page-size';
import Link from 'next/link';
import { ChevronRight, Printer } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import Pagination from '@/shared/components/Pagination';
import RowActions from '@/shared/components/RowActions';
import ScrollableTable, { STICKY_HEAD_CLASS } from '@/shared/components/ScrollableTable';
import SelectAllCheckbox from '@/shared/components/SelectAllCheckbox';
import DetailSheet from '@/shared/components/DetailSheet';
import { useDetailParam } from "@/shared/hooks/useDetailParam";
import { FilterToggle } from '@/domains/inventory/components/data-barang/DataBarangToolbar';
import { formatAngka, formatRupiah } from '@/domains/ppic/data/dokubah';
import { cn } from '@/lib/utils';
import ActionIcon from '@/shared/components/ActionIcon';
import { downloadCsv } from '@/shared/lib/csv';
import { useApiData } from '@/shared/lib/use-api-data';
import { usePage } from '@/shared/lib/use-page';
import { toast } from 'sonner';
import { fetchAllPagesResult } from '@/shared/lib/fetch-all';
import { getPurchaseOrder, listPurchaseOrders } from '@/domains/purchasing/api';
import { toDateRange } from '@/domains/inventory/date';
import { detailPoPath, editPoPath, lihatPermintaanPoPath } from '@/domains/purchasing/data/pembelian';
import { LazyLineTable } from '@/shared/components/LineTable';
import { pin, PIN_HOVER, PIN_ZEBRA, ROW_IGNORE, TABLE, THEAD, TH, TD, TD_EMPTY } from '@/shared/components/table-styles';
import SortableTh, { useSort } from '@/shared/components/SortableTh';
import { ExportExcellButton } from '@/shared/components/Tombol';
import DateFilter from '@/shared/components/DateFilter';
import SelectionBanner from '@/shared/components/SelectionBanner';
import { useCan } from '@/domains/auth/user-context';
import { useSelection } from '@/shared/lib/use-selection';
import { printPurchaseOrders } from '@/domains/purchasing/export/print-po';
import type { PurchaseOrder, PurchaseOrderStatus } from '@/domains/purchasing/types';
import StatusBadge, { type BadgeTone } from '@/shared/components/StatusBadge';
import { formatDate } from '@/shared/lib/format-date';
import ListToolbar from '@/shared/components/ListToolbar';
import PageTitle from '@/shared/components/PageTitle';

export const STATUS_TONE: Record<PurchaseOrderStatus, BadgeTone> = {
  DRAFT: 'amber',
  ISSUED: 'blue',
  PARTIALLY_RECEIVED: 'amber',
  RECEIVED: 'green',
  CANCELLED: 'red',
};

export const PO_STATUS_LABEL: Record<PurchaseOrderStatus, string> = {
  DRAFT: 'Draf',
  ISSUED: 'Diterbitkan',
  PARTIALLY_RECEIVED: 'Diterima Sebagian',
  RECEIVED: 'Diterima',
  CANCELLED: 'Dibatalkan',
};

// Lebar kolom (px). Kolom beku (centang, chevron, Nomor PO di kiri; Aksi di kanan) wajib tetap.
const WIDTHS = [44, 32, 180, 130, 240, 170, 72];
const PIN_LEFT = 3;
const PIN_RIGHT = 1;

// Isi panel detail PO: ringkasan dari baris daftar, barang dan total dimuat dari detail PO.
function PoSheetBody({ po }: { po: Omit<PurchaseOrder, 'barang'> }) {
  const { data, loading, error } = useApiData(() => getPurchaseOrder(po.id), `po-sheet|${po.id}`, 'Gagal memuat rincian PO.');
  return (
    <>
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 mb-6">
        {([
          ['Nomor PO', po.nomorPo],
          ['Tanggal', formatDate(po.tanggalPo)],
          ['Supplier', po.supplierName],
          ['Status', PO_STATUS_LABEL[po.status] ?? po.status],
        ] as const).map(([k, v]) => (
          <div key={k} className="flex flex-col">
            <dt className="text-gray-500">{k}</dt>
            <dd className="font-semibold text-gray-900 break-words">{v}</dd>
          </div>
        ))}
      </dl>
      {error ? <p role="alert" className="text-sm text-red-600">{error}</p> : loading || !data ? <p role="status" className="text-sm text-gray-500">Memuat rincian PO...</p> : (
        <>
          <div className="overflow-x-auto border border-gray-200 rounded-lg">
            <table className={cn(TABLE, 'whitespace-nowrap')}>
              <thead className={THEAD}><tr>{['Barang', 'Jumlah', 'Harga/Sat', 'Total'].map((t) => <th key={t} scope="col" className={cn(TH, t !== 'Barang' && 'text-right')}>{t}</th>)}</tr></thead>
              <tbody>
                {data.barang.map((b, i) => (
                  <tr key={i} className="border-b border-gray-100">
                    <td className={cn(TD, 'whitespace-normal')}>{b.namaBarang}<span className="block text-xs text-gray-500">{b.kodeBarang}</span></td>
                    <td className={cn(TD, 'text-right')}>{formatAngka(b.jumlah)} {b.satuan}</td>
                    <td className={cn(TD, 'text-right')}>{formatRupiah(b.hargaSatuan)}</td>
                    <td className={cn(TD, 'text-right')}>{formatRupiah(b.jumlah * b.hargaSatuan - b.diskon)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <dl className="mt-4 flex items-center justify-between text-sm"><dt className="font-semibold text-xs">Grand Total</dt><dd className="font-bold text-gray-900">{formatRupiah(data.grandTotal)}</dd></dl>
        </>
      )}
    </>
  );
}

export default function POBarang() {
  const pageSize = usePageSize();
  const canView = useCan('purchase-order.view');
  const canUpdate = useCan('purchase-order.update');
  const canReview = useCan('purchase-request.approve');
  const [searchQuery, setSearchQuery] = useState('');
  const filterKey = searchQuery.trim();
  const { sort, toggle, params: sortParams } = useSort();
  const [showFilter, setShowFilter] = useState(false);
  const [filterDay, setFilterDay] = useState("");
  const [filterMonth, setFilterMonth] = useState("");
  const [filterYear, setFilterYear] = useState("");
  // ?status=<PurchaseOrderStatus> dari kartu dashboard.
  const [statusFilter, setStatusFilter] = useUrlFilter<PurchaseOrderStatus>('status', Object.keys(PO_STATUS_LABEL));
  const range = toDateRange(filterDay, filterMonth, filterYear);
  const activeCount = [filterDay, filterMonth, filterYear].filter(Boolean).length;
  const [page, setPage] = usePage(`${filterKey}|${JSON.stringify(sortParams)}|${JSON.stringify(range)}|${statusFilter}`);
  const { data: result, loading, error } = useApiData(
    () => canView ? listPurchaseOrders({ page, pageSize, search: filterKey || undefined, status: statusFilter || undefined, ...sortParams, ...range }) : Promise.resolve({ rows: [], total: 0, page, pageSize }),
    `purchase-orders|${canView}|${filterKey}|${JSON.stringify(sortParams)}|${JSON.stringify(range)}|${statusFilter}|${page}`,
    'Gagal memuat PO Barang.',
  );
  const filteredData = result?.rows ?? [];
  // PO yang detailnya terbuka di panel kanan (diambil dari baris daftar).
  const { detailNo: detailId, show: setDetailId } = useDetailParam();
  const detailIndex = detailId === null ? -1 : filteredData.findIndex((r) => r.id === detailId);
  const detail = detailIndex >= 0 ? filteredData[detailIndex] : null;
  const total = result?.total ?? 0;
  const selection = useSelection<Omit<PurchaseOrder, 'barang'>>(String(canView));
  const [printing, setPrinting] = useState(false);
  const printingRef = useRef(false);
  const [printNotice, setPrintNotice] = useState<{ error: boolean; text: string } | null>(null);

  const handlePrint = async () => {
    if (!canView || printingRef.current || selection.size === 0) return;
    printingRef.current = true;
    setPrinting(true);
    setPrintNotice(null);
    const chosen = selection.rows;
    const loaded: PurchaseOrder[] = [];
    const failed: string[] = [];
    try {
      for (let start = 0; start < chosen.length; start += 4) {
        const group = chosen.slice(start, start + 4);
        const results = await Promise.allSettled(group.map((row) => getPurchaseOrder(row.id)));
        results.forEach((result, index) => {
          if (result.status === 'fulfilled') loaded.push(result.value);
          else failed.push(`${group[index].nomorPo}: ${result.reason instanceof Error ? result.reason.message : 'Gagal memuat data PO.'}`);
        });
      }
      if (failed.length > 0) {
        setPrintNotice({ error: true, text: `Cetak dibatalkan; belum ada dialog cetak yang dibuka. Berhasil dimuat (${loaded.length}): ${loaded.map((po) => po.nomorPo).join(', ') || 'tidak ada'}. Gagal dimuat (${failed.length}): ${failed.join('; ')}.` });
        return;
      }
      await printPurchaseOrders(loaded);
      setPrintNotice({ error: false, text: `Dialog cetak dibuka untuk ${loaded.length} PO: ${loaded.map((po) => po.nomorPo).join(', ')}.` });
    } catch {
      setPrintNotice({ error: true, text: `Gagal membuka dialog cetak untuk ${chosen.map((po) => po.nomorPo).join(', ')}. Pilihan tetap tersimpan; silakan coba lagi.` });
    } finally {
      printingRef.current = false;
      setPrinting(false);
    }
  };

  // Ekspor mengambil semua PO terfilter saat diklik, bukan hanya halaman yang tampil.
  const handleExportCSV = async () => {
    const toastId = toast.loading(`Menyiapkan ${total.toLocaleString('id-ID')} baris…`);
    try {
      const all = (await fetchAllPagesResult((p, size) => listPurchaseOrders({ page: p, pageSize: size, search: filterKey || undefined, status: statusFilter || undefined, ...sortParams, ...range }))).rows;
      const rows: unknown[][] = [['No', 'Tanggal', 'Nomor PO', 'Supplier', 'Status']];
      all.forEach((item, index) => rows.push([index + 1, item.tanggalPo.slice(0, 10), item.nomorPo, item.supplierName, PO_STATUS_LABEL[item.status] ?? item.status]));
      downloadCsv('PO_Barang.csv', rows);
      toast.dismiss(toastId);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengekspor PO.', { id: toastId });
    }
  };

  const at = (i: number, cls = '', headCell = false) => {
    const p = pin(WIDTHS, i, PIN_LEFT, PIN_RIGHT, headCell);
    return { className: cn(cls, p.className), style: p.style };
  };
  const hasSelection = selection.size > 0;
  // PO yang barisnya dibuka di tabel; barangnya dimuat dari detail PO saat dibuka.
  const [expanded, setExpanded] = useState<Set<number>>(() => new Set());
  const toggleOpen = (id: number, to?: boolean) => setExpanded((prev) => {
    const next = new Set(prev);
    if (to ?? !next.has(id)) next.add(id); else next.delete(id);
    return next;
  });

  return (
    <div className="flex flex-col animate-in fade-in duration-500">
      <PageTitle title="PO barang" description="Kelola pemesanan pembelian barang."
        actions={<ExportExcellButton iconOnly onClick={handleExportCSV} disabled={loading || filteredData.length === 0} />}
      />

      <div className="list-card">
        <ListToolbar tableId="purchasing.po-barang"
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          searchLabel="Cari PO Barang"
          actions={<>
            {canView && (
              <Button type="button" variant={hasSelection ? 'outline' : 'ghost'} size="lg" onClick={() => void handlePrint()} disabled={printing || !hasSelection} title="Cetak">
                <Printer className="w-4 h-4" />
                <span>{printing ? 'Menyiapkan cetak...' : 'Cetak'}</span>
              </Button>
            )}
            <FilterToggle open={showFilter} count={activeCount} onToggle={() => setShowFilter((v) => !v)} />
          </>}
        >
          {statusFilter && <FilterChip label={`Status: ${PO_STATUS_LABEL[statusFilter]}`} onClear={() => setStatusFilter('')} />}
        </ListToolbar>

        {showFilter && (
          <DateFilter
            className="flex flex-wrap items-center gap-2 px-4 py-3 border-b border-gray-100 bg-white"
            day={filterDay}
            month={filterMonth}
            year={filterYear}
            onDayChange={setFilterDay}
            onMonthChange={setFilterMonth}
            onYearChange={setFilterYear}
            onReset={() => { setFilterDay(''); setFilterMonth(''); setFilterYear(''); }}
          />
        )}

        {!canView && <p role="alert" className="mx-4 mt-4 text-sm text-gray-500">Anda tidak memiliki izin untuk melihat PO Barang.</p>}

        {error && (
          <div className="mx-4 mt-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg">{error}</div>
        )}

        <SelectionBanner
          count={selection.size}
          unit="PO"
          clearLabel="Reset pilihan PO"
          disabled={printing}
          onClear={() => { selection.clear(); setPrintNotice(null); }}
        />
        {printNotice && <p role={printNotice.error ? 'alert' : 'status'} className={`mx-4 my-3 rounded-lg p-3 text-sm ${printNotice.error ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-700'}`}>{printNotice.text}</p>}

        <ScrollableTable tableId="purchasing.po-barang" ariaLabel="Tabel PO barang" reserve={112}>
          <table className={cn(TABLE, 'whitespace-nowrap')}>
            <thead className={`${STICKY_HEAD_CLASS} ${THEAD}`}>
              <tr>
                <th scope="col" {...at(0, TH, true)}>
                  {canView && <SelectAllCheckbox ariaLabel="Centang semua PO di halaman ini" checked={selection.allSelected(filteredData)} indeterminate={filteredData.some((r) => selection.isSelected(r.id))} disabled={loading || printing || filteredData.length === 0} onChange={() => { selection.toggleMany(filteredData); setPrintNotice(null); }} className="h-4 w-4 accent-primary" />}
                </th>
                <th scope="col" {...at(1, cn(TH, 'px-1'), true)} />
                <th scope="col" {...at(2, TH, true)}>Nomor PO</th>
                <SortableTh label="Tanggal" sortKey="date" sort={sort} onSort={toggle} {...at(3, TH, true)} />
                <th scope="col" {...at(4, TH, true)}>Supplier</th>
                <SortableTh label="Status" sortKey="status" sort={sort} onSort={toggle} {...at(5, TH, true)} />
                <th scope="col" {...at(6, cn(TH, 'text-center'), true)}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={7} className={TD_EMPTY}>Memuat data...</td></tr>
              )}
              {!loading && filteredData.length === 0 && (
                <tr><td colSpan={7} className={TD_EMPTY}>Belum ada PO Barang.</td></tr>
              )}
              {!loading && filteredData.map((item, rowIndex) => {
                const terbuka = expanded.has(item.id);
                const warna = item.id === detailId || terbuka || selection.isSelected(item.id) ? 'bg-primary-tint [--pin-bg:var(--primary-tint)]' : rowIndex % 2 === 1 ? PIN_ZEBRA : undefined;
                return (
                <React.Fragment key={item.id}>
                <tr
                  tabIndex={0}
                  aria-expanded={terbuka}
                  className={cn('border-b border-gray-100 group cursor-pointer', PIN_HOVER, warna, item.id === detailId && 'shadow-[inset_3px_0_0_var(--primary)]')}
                  onClick={(event) => {
                    if (!event.currentTarget.contains(event.target as Node)) return;
                    if ((event.target as Element).closest(ROW_IGNORE)) return;
                    toggleOpen(item.id);
                  }}
                  onKeyDown={(event) => {
                    if (event.target !== event.currentTarget) return;
                    if (event.key === 'ArrowRight') toggleOpen(item.id, true);
                    else if (event.key === 'ArrowLeft') toggleOpen(item.id, false);
                    else if (event.key === 'Enter' || event.key === ' ') toggleOpen(item.id);
                    else return;
                    event.preventDefault();
                  }}
                >
                  <td {...at(0, TD)}>
                    {canView && <input type="checkbox" aria-label={`Centang ${item.nomorPo}`} checked={selection.isSelected(item.id)} disabled={printing} onChange={() => { selection.toggle(item); setPrintNotice(null); }} className={cn('h-4 w-4 accent-primary', !hasSelection && 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100')} />}
                  </td>
                  <td {...at(1, cn(TD, 'px-1 text-center'))}>
                    <button type="button" onClick={() => toggleOpen(item.id)} aria-expanded={terbuka} aria-label={`${terbuka ? 'Tutup' : 'Buka'} barang ${item.nomorPo}`} className="p-0.5 rounded text-gray-500 hover:text-gray-900 hover:bg-gray-200/60">
                      <ChevronRight className={cn('w-4 h-4 transition-transform', terbuka && 'rotate-90')} />
                    </button>
                  </td>
                  <td {...at(2, cn(TD, 'font-medium text-gray-800'))}>
                    {canView ? <button type="button" onClick={() => setDetailId(item.id)} aria-label={`Lihat rincian ${item.nomorPo}`} className="text-left font-semibold text-primary hover:underline">{item.nomorPo}</button> : item.nomorPo}
                  </td>
                  <td {...at(3, TD)}>{formatDate(item.tanggalPo)}</td>
                  <td {...at(4, TD)}>{item.supplierName}</td>
                  <td {...at(5, TD)}>
                    <StatusBadge tone={STATUS_TONE[item.status] ?? 'gray'}>{PO_STATUS_LABEL[item.status] ?? item.status}</StatusBadge>
                  </td>
                  <td {...at(6, cn(TD, 'text-center'))}>
                    <div className="flex items-center justify-center">
                      <RowActions label={`Aksi PO ${item.nomorPo}`} items={[
                        { key: 'detail', label: 'Lihat Detail PO', href: detailPoPath(item.id), icon: <ActionIcon action="detail" />, hidden: !canView },
                        { key: 'edit', label: `Edit ${item.nomorPo}`, href: editPoPath(item.id), icon: <ActionIcon action="edit" />, hidden: !(canUpdate && item.status === 'DRAFT') },
                        { key: 'request', label: 'Lihat Permintaan', href: lihatPermintaanPoPath(item.approvalRequestId ?? 0), icon: <ActionIcon action="detail" />, hidden: !(canReview && item.approvalRequestId !== null) },
                      ]} />
                    </div>
                  </td>
                </tr>
                {terbuka && (
                  <tr className={cn('border-b border-gray-100', warna)}>
                    <td colSpan={7} className="p-0">
                      <div className="py-2 pl-14 pr-6">
                        <LazyLineTable
                          cacheKey={`po|${item.id}`}
                          load={async () => (await getPurchaseOrder(item.id)).barang}
                          columns={[
                            { label: 'Kode', render: (b) => <span className="font-mono text-xs text-gray-500">{b.kodeBarang}</span> },
                            { label: 'Barang', render: (b) => b.namaBarang },
                            { label: 'Jumlah', align: 'right', render: (b) => `${formatAngka(b.jumlah)} ${b.satuan}` },
                            { label: 'Diterima', align: 'right', render: (b) => formatAngka(b.qtyReceived ?? 0) },
                            { label: 'Harga/Sat', align: 'right', render: (b) => formatRupiah(b.hargaSatuan) },
                            { label: 'Total', align: 'right', render: (b) => formatRupiah(b.jumlah * b.hargaSatuan - b.diskon) },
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
        <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />
      </div>

      {detail && (
        <DetailSheet
          open
          onOpenChange={(open) => { if (!open) setDetailId(null); }}
          title={detail.nomorPo}
          subtitle={detail.supplierName}
          position={{ index: detailIndex, total: filteredData.length }}
          onPrev={detailIndex > 0 ? () => setDetailId(filteredData[detailIndex - 1].id) : undefined}
          onNext={detailIndex < filteredData.length - 1 ? () => setDetailId(filteredData[detailIndex + 1].id) : undefined}
          width="w-full data-[side=right]:sm:max-w-[640px]"
          footer={
            <div className="flex flex-wrap items-center justify-end gap-2">
              {canReview && detail.approvalRequestId !== null && (
                <Link href={lihatPermintaanPoPath(detail.approvalRequestId)} className={buttonVariants({ variant: 'outline', size: 'sm' })}>Lihat Permintaan</Link>
              )}
              {canUpdate && detail.status === 'DRAFT' && (
                <Link href={editPoPath(detail.id)} className={buttonVariants({ variant: 'outline', size: 'sm' })}>Edit PO</Link>
              )}
              <Link href={detailPoPath(detail.id)} className={buttonVariants({ size: 'sm' })}>Buka halaman detail</Link>
            </div>
          }
        >
          <PoSheetBody key={detail.id} po={detail} />
        </DetailSheet>
      )}
    </div>
  );
}
