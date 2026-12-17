"use client";

import { useRef, useState } from 'react';
import Link from 'next/link';
import { Printer, Search } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import Pagination from '@/shared/components/Pagination';
import RowActions from '@/shared/components/RowActions';
import ScrollableTable, { STICKY_HEAD_CLASS } from '@/shared/components/ScrollableTable';
import SelectAllCheckbox from '@/shared/components/SelectAllCheckbox';
import DetailSheet from '@/shared/components/DetailSheet';
import TableFooter from '@/shared/components/TableFooter';
import { FilterToggle } from '@/domains/inventory/components/data-barang/DataBarangToolbar';
import { formatAngka, formatRupiah } from '@/domains/ppic/data/dokubah';
import { cn } from '@/lib/utils';
import ActionIcon from '@/shared/components/ActionIcon';
import { downloadCsv } from '@/shared/lib/csv';
import { useApiData } from '@/shared/lib/use-api-data';
import { usePage } from '@/shared/lib/use-page';
import { getPurchaseOrder, listPurchaseOrders } from '@/domains/purchasing/api';
import { toDateRange } from '@/domains/inventory/date';
import { detailPoPath, editPoPath, lihatPermintaanPoPath } from '@/domains/purchasing/data/pembelian';
import { pin, PIN_HOVER, ROW_IGNORE, TABLE, THEAD, TH, TD, TD_EMPTY } from '@/shared/components/table-styles';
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

// Lebar kolom (px). Kolom beku (centang, No, Nomor PO di kiri; Aksi di kanan) wajib tetap.
const WIDTHS = [44, 56, 180, 130, 240, 170, 72];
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
          <dl className="mt-4 flex items-center justify-between text-sm"><dt className="font-semibold uppercase text-xs">Grand Total</dt><dd className="font-bold text-gray-900">{formatRupiah(data.grandTotal)}</dd></dl>
        </>
      )}
    </>
  );
}

export default function POBarang() {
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
  const range = toDateRange(filterDay, filterMonth, filterYear);
  const activeCount = [filterDay, filterMonth, filterYear].filter(Boolean).length;
  const [page, setPage] = usePage(`${filterKey}|${JSON.stringify(sortParams)}|${JSON.stringify(range)}`);
  const { data: result, loading, error } = useApiData(
    () => canView ? listPurchaseOrders({ page, pageSize: 20, search: filterKey || undefined, ...sortParams, ...range }) : Promise.resolve({ rows: [], total: 0, page, pageSize: 20 }),
    `purchase-orders|${canView}|${filterKey}|${JSON.stringify(sortParams)}|${JSON.stringify(range)}|${page}`,
    'Gagal memuat PO Barang.',
  );
  const filteredData = result?.rows ?? [];
  // PO yang detailnya terbuka di panel kanan (diambil dari baris daftar).
  const [detailId, setDetailId] = useState<number | null>(null);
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

  const handleExportCSV = () => {
    const rows: unknown[][] = [['No', 'Tanggal', 'Nomor PO', 'Supplier', 'Status']];
    filteredData.forEach((item, index) => rows.push([(page - 1) * 20 + index + 1, item.tanggalPo.slice(0, 10), item.nomorPo, item.supplierName, PO_STATUS_LABEL[item.status] ?? item.status]));
    downloadCsv(`PO_Barang_halaman-${page}.csv`, rows);
  };

  const at = (i: number, cls = '', headCell = false) => {
    const p = pin(WIDTHS, i, PIN_LEFT, PIN_RIGHT, headCell);
    return { className: cn(cls, p.className), style: p.style };
  };
  const hasSelection = selection.size > 0;

  return (
    <div className="-m-4 md:-m-6 flex flex-col animate-in fade-in duration-500">
      <PageTitle title="PO barang" description="Kelola pemesanan pembelian barang." />

      <div className="flex flex-col">
        <div className="px-6 py-3 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative max-w-md w-full">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-4 w-4 text-gray-400" />
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              maxLength={100}
              placeholder="Cari"
              aria-label="Cari PO Barang"
              className="block w-full pl-10 pr-3 py-1.5 border border-gray-200 rounded-lg leading-5 bg-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary sm:text-sm transition-all h-9"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 sm:justify-end">
            {canView && (
              <Button type="button" variant={hasSelection ? 'outline' : 'ghost'} size="lg" onClick={() => void handlePrint()} disabled={printing || !hasSelection} title="Cetak">
                <Printer className="w-4 h-4" />
                <span>{printing ? 'Menyiapkan cetak...' : 'Cetak'}</span>
              </Button>
            )}
            <ExportExcellButton iconOnly onClick={handleExportCSV} disabled={loading || filteredData.length === 0} />
            <FilterToggle open={showFilter} count={activeCount} onToggle={() => setShowFilter((v) => !v)} />
          </div>
        </div>

        {showFilter && (
          <DateFilter
            className="flex flex-wrap items-center gap-2 px-6 py-3 border-b border-gray-100 bg-white"
            day={filterDay}
            month={filterMonth}
            year={filterYear}
            onDayChange={setFilterDay}
            onMonthChange={setFilterMonth}
            onYearChange={setFilterYear}
            onReset={() => { setFilterDay(''); setFilterMonth(''); setFilterYear(''); }}
          />
        )}

        {!canView && <p role="alert" className="mx-6 mt-4 text-sm text-gray-500">Anda tidak memiliki izin untuk melihat PO Barang.</p>}

        {error && (
          <div className="mx-6 mt-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg">{error}</div>
        )}

        <SelectionBanner
          count={selection.size}
          unit="PO"
          clearLabel="Reset pilihan PO"
          disabled={printing}
          onClear={() => { selection.clear(); setPrintNotice(null); }}
        />
        {printNotice && <p role={printNotice.error ? 'alert' : 'status'} className={`mx-6 my-3 rounded-lg p-3 text-sm ${printNotice.error ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-700'}`}>{printNotice.text}</p>}

        <ScrollableTable ariaLabel="Tabel PO barang" reserve={112}>
          <table className={cn(TABLE, 'whitespace-nowrap')}>
            <thead className={`${STICKY_HEAD_CLASS} ${THEAD}`}>
              <tr>
                <th scope="col" {...at(0, TH, true)}>
                  {canView && <SelectAllCheckbox ariaLabel="Centang semua PO di halaman ini" checked={selection.allSelected(filteredData)} indeterminate={filteredData.some((r) => selection.isSelected(r.id))} disabled={loading || printing || filteredData.length === 0} onChange={() => { selection.toggleMany(filteredData); setPrintNotice(null); }} className="h-4 w-4 accent-primary" />}
                </th>
                <th scope="col" {...at(1, TH, true)}>No</th>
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
              {!loading && filteredData.map((item, index) => (
                <tr
                  key={item.id}
                  tabIndex={canView ? 0 : undefined}
                  className={cn('border-b border-gray-100 group', PIN_HOVER, canView && 'cursor-pointer', item.id === detailId && 'bg-primary-tint [--pin-bg:var(--primary-tint)] shadow-[inset_3px_0_0_var(--primary)]', selection.isSelected(item.id) && item.id !== detailId && 'bg-primary-tint [--pin-bg:var(--primary-tint)]')}
                  onClick={canView ? (event) => {
                    if (!event.currentTarget.contains(event.target as Node)) return;
                    if ((event.target as Element).closest(ROW_IGNORE)) return;
                    setDetailId(item.id);
                  } : undefined}
                  onKeyDown={canView ? (event) => {
                    if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
                    event.preventDefault();
                    setDetailId(item.id);
                  } : undefined}
                >
                  <td {...at(0, TD)}>
                    {canView && <input type="checkbox" aria-label={`Centang ${item.nomorPo}`} checked={selection.isSelected(item.id)} disabled={printing} onChange={() => { selection.toggle(item); setPrintNotice(null); }} className={cn('h-4 w-4 accent-primary', !hasSelection && 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100')} />}
                  </td>
                  <td {...at(1, cn(TD, 'text-gray-500'))}>{(page - 1) * 20 + index + 1}</td>
                  <td {...at(2, cn(TD, 'font-semibold text-gray-900'))}>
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
              ))}
            </tbody>
          </table>
        </ScrollableTable>
        <Pagination page={page} pageSize={20} total={total} onPageChange={setPage} />
        <TableFooter total={total} unit="PO" className="px-6 py-2" />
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
