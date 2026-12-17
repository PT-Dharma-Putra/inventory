'use client';

import SelectField from '@/shared/components/SelectField';
import DatePicker from '@/shared/components/DatePicker';
import { escapeHtml } from '@/shared/lib/escape-html';
import React, { useState } from 'react';
import { usePathname } from 'next/navigation';
import { Search, Loader2, AlertCircle, Package, Truck, CheckCircle2, Inbox, X } from 'lucide-react';
import { displayDateTime, monthStart, todayIso } from '@/domains/inventory/date';
import { cetakHtml } from '@/shared/lib/print-html';
import { cancelInbound, exportInboundReport, getInboundReport } from '@/domains/inventory/api';
import BatalkanTransaksi, { BadgeDibatalkan, InfoPembatalan } from './BatalkanTransaksi';
import type { InboundReport, InboundRow, InboundSource } from '@/domains/inventory/types';
import { ApiError } from '@/shared/lib/api-client';
import { useApiData } from '@/shared/lib/use-api-data';
import { fetchAllPagesResult } from '@/shared/lib/fetch-all';
import ScrollableTable, { STICKY_HEAD_CLASS } from '@/shared/components/ScrollableTable';
import TableFooter from '@/shared/components/TableFooter';
import StatusBadge from '@/shared/components/StatusBadge';
import { QC_STATUS } from '@/domains/inventory/status';
import { ExportExcellButton, PrintPdfButton } from '@/shared/components/Tombol';
import SortableTh, { useSort } from '@/shared/components/SortableTh';
import DetailSheet from '@/shared/components/DetailSheet';
import { detailNav, useDetailParam } from '@/shared/hooks/useDetailParam';
import { LABEL } from '@/shared/components/form-styles';
import { formatDate } from '@/shared/lib/format-date';
import { cn } from '@/lib/utils';
import { pin, PIN_TINT, ROW_IGNORE, TABLE, TD, TH, THEAD, TR } from '@/shared/components/table-styles';

const W = { no: 56, ref: 180, tanggal: 200, sumber: 240, qty: 180, qc: 130, lokasi: 120 };
import PageTitle from '@/shared/components/PageTitle';

const SUMBER_LABEL: Record<InboundSource, string> = {
  SUPPLIER: 'Supplier External',
  PRODUKSI: 'Produksi Internal',
  KLIEN: 'Barang Kembali (Klien)',
};

const sumberName = (item: InboundRow) => item.supplierName ?? item.clientName ?? '-';

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 border-b border-gray-100 last:border-b-0">
      <span className="text-gray-500 shrink-0">{label}</span>
      <div className="text-right">{children}</div>
    </div>
  );
}

const emptySummary = {
  total: 0,
  supplier: 0,
  produksi: 0,
  klien: 0,
  qtyTotal: 0,
  qtySupplier: 0,
  qtyProduksi: 0,
  qtyKlien: 0,
};

export default function LaporanBarangMasuk() {
  const showSourceFilter = !usePathname()?.startsWith('/dashboard/gudang/');
  const [filterSumber, setFilterSumber] = useState<'ALL' | InboundSource>('ALL');
  const [startDate, setStartDate] = useState<string>(monthStart());
  const [endDate, setEndDate] = useState<string>(todayIso());
  const [searchQuery, setSearchQuery] = useState<string>('');

  const { sort, toggle, params: sortParams } = useSort();

  const [actionError, setActionError] = useState('');
  const [exporting, setExporting] = useState(false);

  const filters = {
    q: searchQuery || undefined,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
    source: !showSourceFilter || filterSumber === 'ALL' ? undefined : filterSumber,
  };

  const filterKey = JSON.stringify([filters, sortParams]);

  const {
    data: report,
    loading,
    error,
    reload,
  } = useApiData(
    () => fetchAllPagesResult<InboundRow, Pick<InboundReport, 'summary' | 'filteredSummary'>>((page, pageSize) => getInboundReport({ ...filters, ...sortParams, page, pageSize })),
    `${filterKey}|all`,
    'Gagal memuat laporan barang masuk.',
  );

  const handleExport = async () => {
    setExporting(true);
    setActionError('');
    try {
      await exportInboundReport(filters);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Gagal mengekspor laporan.');
    } finally {
      setExporting(false);
    }
  };

  const handlePrintPdf = async () => {
    setActionError('');

    const sumberText = !showSourceFilter || filterSumber === 'ALL' ? 'Semua Sumber' : SUMBER_LABEL[filterSumber];
    const periodeText = `${startDate ? formatDate(startDate) : '-'} s/d ${endDate ? formatDate(endDate) : '-'}`;

    const pageQty = rows.reduce((sum, r) => sum + r.qtyArrived, 0);
    const bySource = (source: InboundSource) => {
      const list = rows.filter((r) => r.source === source);
      return { n: list.length, qty: list.reduce((sum, r) => sum + r.qtyArrived, 0) };
    };

    const bodyRows = rows
      .map((item, index) => {
        const referensi =
          escapeHtml(item.referenceNo ?? '-') +
          (item.supplierDeliveryNo ? `<div class="sub">(SJ: ${escapeHtml(item.supplierDeliveryNo)})</div>` : '');
        const sumber =
          escapeHtml(sumberName(item)) + `<div class="sub">(${escapeHtml(SUMBER_LABEL[item.source])})</div>`;
        const qc = item.statusQc ? QC_STATUS[item.statusQc].label : '-';

        return `
          <tr>
            <td class="center">${index + 1}</td>
            <td>${escapeHtml(displayDateTime(item.date, item.createdAt))}</td>
            <td>${referensi}</td>
            <td>${sumber}</td>
            <td class="right">${item.qtyArrived.toLocaleString('id-ID')}</td>
            <td class="center">${escapeHtml(qc)}</td>
            <td class="center">${escapeHtml(item.locationCode ?? '-')}</td>
          </tr>`;
      })
      .join('');

    const emptyRow = `<tr><td colspan="7" class="center">Tidak ada data penerimaan barang masuk.</td></tr>`;

    const html = `<!doctype html>
        <html>
          <head>
            <title>Rekap Barang Masuk</title>
            <style>
              @page { size: A4 landscape; margin: 12mm; }
              body { font-family: Arial, sans-serif; color: #111; }
              h1 { font-size: 18px; margin: 0 0 4px; text-transform: uppercase; }
              .meta { font-size: 12px; margin: 0 0 12px; color: #444; }
              .summary { font-size: 12px; margin: 0 0 12px; }
              .summary span { margin-right: 24px; }
              table { width: calc(100% - 2mm); border-collapse: collapse; font-size: 11px; }
              th, td { border: 1px solid #999; padding: 6px 8px; text-align: left; vertical-align: top; }
              th { background: #eee; }
              thead { display: table-header-group; }
              tr { page-break-inside: avoid; }
              .center { text-align: center; }
              .right { text-align: right; }
              .sub { font-size: 10px; color: #555; }
            </style>
          </head>
          <body>
            <h1>Rekap Barang Masuk</h1>
            <p class="meta">Periode: ${escapeHtml(periodeText)} &nbsp;|&nbsp; Sumber: ${escapeHtml(sumberText)}${
              searchQuery ? ` &nbsp;|&nbsp; Pencarian: ${escapeHtml(searchQuery)}` : ''
            }</p>
            <p class="summary">
              <span><b>Total:</b> ${pageQty.toLocaleString('id-ID')} Qty / ${rows.length.toLocaleString('id-ID')} Transaksi</span>
              <span><b>Supplier:</b> ${bySource('SUPPLIER').qty.toLocaleString('id-ID')} Qty (${bySource('SUPPLIER').n.toLocaleString('id-ID')} Transaksi)</span>
              <span><b>Produksi:</b> ${bySource('PRODUKSI').qty.toLocaleString('id-ID')} Qty (${bySource('PRODUKSI').n.toLocaleString('id-ID')} Transaksi)</span>
            </p>
            <table>
              <thead>
                <tr>
                  <th class="center">No</th>
                  <th>Tgl &amp; Jam Penerimaan</th>
                  <th>No. Referensi / PO</th>
                  <th>Sumber / Pemasok</th>
                  <th class="right">Total Volume Item (Qty)</th>
                  <th class="center">Status QC</th>
                  <th class="center">Lokasi</th>
                </tr>
              </thead>
              <tbody>${rows.length ? bodyRows : emptyRow}</tbody>
            </table>
          </body>
        </html>`;

    try {
      await cetakHtml(html, 'rekap barang masuk');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal mencetak laporan.');
    }
  };

  const rows = report?.rows ?? [];
  const summary = report?.first.summary ?? emptySummary;
  // the total card follows the source filter like the table; the other cards stay per category
  const totalSummary = report?.first.filteredSummary ?? summary;

  const detail = useDetailParam();
  const nav = detailNav(rows, (r) => r.id, detail.detailId);
  // Saat daftar dimuat ulang (mis. setelah pembatalan), panel tetap menampilkan baris terakhir.
  const [lastRow, setLastRow] = useState<InboundRow | null>(null);
  if (nav.row && nav.row !== lastRow) setLastRow(nav.row);
  const selectedDetail = detail.detailId !== null && String(lastRow?.id) === detail.detailId ? lastRow : null;

  const widths = [W.no, W.ref, W.tanggal, W.sumber, W.qty, W.qc, W.lokasi];
  const P = (i: number, head = false) => pin(widths, i, 2, 0, head);
  const at = (i: number, cls = '', head = false) => ({ className: cn(cls, P(i, head).className), style: P(i, head).style });

  return (
    <div className="-m-4 md:-m-6 flex flex-col animate-in fade-in duration-500">
      <PageTitle title="Rekap barang masuk" description="Arsip pencatatan riwayat penerimaan fisik barang dari supplier dan hasil produksi." />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 px-6 py-4 border-b border-gray-100">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-gray-500">Total Inbound Periode Ini</p>
            <p className="text-lg font-bold text-gray-900 mt-0.5 tabular-nums">
              {totalSummary.qtyTotal.toLocaleString('id-ID')} Qty / {totalSummary.total.toLocaleString('id-ID')} Transaksi
            </p>
            <p className="text-xs text-gray-400 mt-0.5">Sesuai filter yang aktif</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Truck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-gray-500">Penerimaan Supplier (PO)</p>
            <p className="text-lg font-bold text-blue-700 mt-0.5 tabular-nums">
              {summary.qtySupplier.toLocaleString('id-ID')} Qty ({summary.supplier.toLocaleString('id-ID')} Transaksi)
            </p>
            <p className="text-xs text-gray-400 mt-0.5">Kedatangan dari pemasok</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-gray-500">Barang Jadi Produksi (QC Pass)</p>
            <p className="text-lg font-bold text-emerald-700 mt-0.5 tabular-nums">
              {summary.qtyProduksi.toLocaleString('id-ID')} Qty ({summary.produksi.toLocaleString('id-ID')} Transaksi)
            </p>
            <p className="text-xs text-gray-400 mt-0.5">Hasil produksi lolos QC</p>
          </div>
        </div>
      </div>

      <div className="flex flex-col">
        <div className="px-6 py-3 border-b border-gray-100 flex flex-wrap items-end justify-between gap-3 print:hidden">
          <div className="flex flex-wrap gap-3 items-end">
            {showSourceFilter && (
              <div>
                <label className={LABEL}>Sumber Inbound</label>
                <SelectField aria-label="Sumber Inbound" value={filterSumber} onValueChange={(v) => setFilterSumber(v as 'ALL' | InboundSource)} className="h-9 min-w-56 rounded-lg bg-white" options={[
                    { value: 'ALL', label: 'Semua Sumber (Supplier / Produksi)' },
                    { value: 'SUPPLIER', label: 'Supplier (PO)' },
                    { value: 'PRODUKSI', label: 'Barang Jadi Produksi' },
                    { value: 'KLIEN', label: 'Barang Kembali' },
                  ]} />
              </div>
            )}

            <div>
              <label className={LABEL}>Periode Tanggal</label>
              <div className="flex items-center gap-2">
                <DatePicker aria-label="Dari tanggal" value={startDate} onChange={setStartDate} />
                <span className="text-xs text-gray-400 font-medium">s/d</span>
                <DatePicker aria-label="Sampai tanggal" value={endDate} onChange={setEndDate} />
              </div>
            </div>

            <div>
              <label className={LABEL}>Pencarian</label>
              <div className="relative flex items-center w-64">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Cari No. PO / SJ / SKU..."
                  value={searchQuery}
                  maxLength={100}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-9 w-full rounded-lg border border-gray-200 bg-white pl-9 pr-8 text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Hapus pencarian"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 text-gray-400 hover:text-gray-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <ExportExcellButton iconOnly onClick={handleExport} disabled={exporting || loading || rows.length === 0} />
            <PrintPdfButton onClick={handlePrintPdf} disabled={loading || rows.length === 0} />
          </div>
        </div>

        {actionError && (
          <div role="alert" className="mx-6 mt-4 p-3 rounded-lg bg-red-50 border border-red-100 text-sm text-red-600 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        <ScrollableTable ariaLabel="Tabel rekap barang masuk" reserve={40}>
        <table className={cn(TABLE, 'whitespace-nowrap')}>
          <thead className={`${STICKY_HEAD_CLASS} ${THEAD}`}>
            <tr>
              <th scope="col" {...at(0, TH, true)}>No</th>
              <SortableTh label="No. Referensi" sortKey="referenceNo" sort={sort} onSort={toggle} {...at(1, TH, true)} />
              <SortableTh label="Tanggal & Jam Penerimaan" sortKey="date" sort={sort} onSort={toggle} {...at(2, TH, true)} />
              <SortableTh label="Sumber / Pemasok" sortKey="supplierName" sort={sort} onSort={toggle} {...at(3, TH, true)} />
              <th scope="col" {...at(4, cn(TH, 'text-right'), true)}>Total Volume Item (Qty)</th>
              <th scope="col" {...at(5, cn(TH, 'text-center'), true)}>Status QC</th>
              <th scope="col" {...at(6, cn(TH, 'text-center'), true)}>Lokasi</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-gray-500">
                  <div className="flex items-center justify-center gap-2.5">
                    <Loader2 className="w-5 h-5 animate-spin text-primary" />
                    <span>Memuat data laporan barang masuk...</span>
                  </div>
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-red-500">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <AlertCircle className="w-6 h-6 text-red-500" />
                    <span className="font-semibold">{error}</span>
                  </div>
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-14 text-center">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <div className="w-12 h-12 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center">
                      <Inbox className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-medium text-gray-700">
                      Tidak ada data penerimaan barang masuk ditemukan.
                    </p>
                    <p className="text-xs text-gray-400">
                      Coba ubah periode tanggal atau kata kunci pencarian.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              rows.map((item, index) => (
                <tr
                  key={item.id}
                  className={cn(TR, 'cursor-pointer', String(item.id) === detail.detailId && `${PIN_TINT} shadow-[inset_3px_0_0_var(--primary)]`)}
                  tabIndex={0}
                  onClick={(event) => {
                    if (!event.currentTarget.contains(event.target as Node) || (event.target as Element).closest(ROW_IGNORE)) return;
                    detail.openDetail(item.id);
                  }}
                  onKeyDown={(event) => {
                    if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
                    event.preventDefault();
                    detail.openDetail(item.id);
                  }}
                >
                  <td {...at(0, cn(TD, 'text-gray-500'))}>{index + 1}</td>
                  <td {...at(1, TD)}>
                    <span className="font-mono font-semibold text-primary">{item.referenceNo ?? '-'}</span>
                    {item.supplierDeliveryNo && (
                      <span className="block text-xs text-gray-400 mt-0.5">SJ: {item.supplierDeliveryNo}</span>
                    )}
                  </td>
                  <td {...at(2, cn(TD, 'text-gray-700 font-medium'))}>{displayDateTime(item.date, item.createdAt)}</td>
                  <td {...at(3, TD)}>
                    <span className="font-medium text-gray-900">{sumberName(item)}</span>
                    <span className="block text-xs text-gray-400 mt-0.5">{SUMBER_LABEL[item.source]}</span>
                    <BadgeDibatalkan row={item} />
                  </td>
                  <td {...at(4, cn(TD, 'text-right font-bold text-gray-900 tabular-nums'))}>
                    {item.qtyArrived.toLocaleString('id-ID')}
                  </td>
                  <td {...at(5, cn(TD, 'text-center'))}>
                    {item.statusQc ? (
                      <StatusBadge tone={QC_STATUS[item.statusQc].tone}>{QC_STATUS[item.statusQc].label}</StatusBadge>
                    ) : (
                      <span className="text-gray-400">-</span>
                    )}
                  </td>
                  <td {...at(6, cn(TD, 'text-center'))}>
                    {item.locationCode ? (
                      <span className="inline-flex px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 font-mono text-xs font-medium">
                        {item.locationCode}
                      </span>
                    ) : (
                      <span className="text-gray-400">-</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        </ScrollableTable>

        <TableFooter total={report?.total ?? rows.length} unit="transaksi" className="px-6 py-2" />
      </div>

      {selectedDetail && (
        <DetailSheet
          open
          onOpenChange={(open) => { if (!open) detail.closeDetail(); }}
          title={selectedDetail.referenceNo ?? selectedDetail.itemName}
          subtitle="Detail Penerimaan Barang"
          position={nav.index >= 0 ? { index: nav.index, total: rows.length } : undefined}
          onPrev={nav.prev ? () => detail.setDetail(nav.prev!.id) : undefined}
          onNext={nav.next ? () => detail.setDetail(nav.next!.id) : undefined}
          footer={
            <div className="flex flex-wrap items-center justify-end gap-2">
              <BatalkanTransaksi
                row={selectedDetail}
                cancel={cancelInbound}
                label="barang masuk"
                onDone={(updated) => { setLastRow(updated); reload(); }}
              />
            </div>
          }
        >
          <InfoPembatalan row={selectedDetail} />
          <div className="text-sm">
            <DetailRow label="No. Referensi / PO">
              <span className="font-mono font-bold text-blue-600">{selectedDetail.referenceNo ?? '-'}</span>
            </DetailRow>
            {selectedDetail.supplierDeliveryNo && (
              <DetailRow label="No. Surat Jalan">
                <span className="font-mono font-medium text-gray-800">{selectedDetail.supplierDeliveryNo}</span>
              </DetailRow>
            )}
            <DetailRow label="Tgl & Jam">
              <span className="font-medium text-gray-800">{displayDateTime(selectedDetail.date, selectedDetail.createdAt)}</span>
            </DetailRow>
            <DetailRow label="Barang">
              <span className="font-medium text-gray-800">
                {selectedDetail.itemCode ? `${selectedDetail.itemCode} - ` : ''}
                {selectedDetail.itemName}
              </span>
            </DetailRow>
            <DetailRow label="Sumber / Pemasok">
              <span className="font-medium text-gray-800">{sumberName(selectedDetail)}</span>
            </DetailRow>
            {selectedDetail.spk && (
              <DetailRow label="SPK">
                <span className="font-medium text-gray-800">{selectedDetail.spk}</span>
              </DetailRow>
            )}
            <DetailRow label="Jumlah Kedatangan">
              <span className="font-bold text-gray-900 tabular-nums">{selectedDetail.qtyArrived.toLocaleString('id-ID')}</span>
            </DetailRow>
            {selectedDetail.qtyPurchased !== null && (
              <DetailRow label="Jumlah Rekap Pembelian">
                <span className="font-bold text-gray-900 tabular-nums">{selectedDetail.qtyPurchased.toLocaleString('id-ID')}</span>
              </DetailRow>
            )}
            <DetailRow label="Status QC">
              {selectedDetail.statusQc ? (
                <StatusBadge tone={QC_STATUS[selectedDetail.statusQc].tone}>
                  {QC_STATUS[selectedDetail.statusQc].label}
                </StatusBadge>
              ) : (
                <span className="text-gray-400">-</span>
              )}
            </DetailRow>
            {selectedDetail.notes && (
              <div className="pt-3">
                <span className="text-gray-500 block mb-1.5">Catatan</span>
                <p className="bg-gray-50 p-3 rounded-xl border border-gray-100 text-xs text-gray-700 leading-relaxed">
                  {selectedDetail.notes}
                </p>
              </div>
            )}
          </div>
        </DetailSheet>
      )}
    </div>
  );
}
