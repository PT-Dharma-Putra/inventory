"use client";

import DatePicker from '@/shared/components/DatePicker';
import { escapeHtml } from '@/shared/lib/escape-html';
import React, { useState } from 'react';
import { Search, Loader2, AlertCircle, PackageMinus, Layers, Inbox, X } from 'lucide-react';
import { monthStart, todayIso } from '@/domains/inventory/date';
import { cancelOutbound, exportOutboundReport, getOutboundReport } from '@/domains/inventory/api';
import BatalkanTransaksi, { BadgeDibatalkan, InfoPembatalan } from './BatalkanTransaksi';
import type { OutboundRow, RecipientType } from '@/domains/inventory/types';
import { ApiError } from '@/shared/lib/api-client';
import { useApiData } from '@/shared/lib/use-api-data';
import { fetchAllPagesResult } from '@/shared/lib/fetch-all';
import ScrollableTable, { STICKY_HEAD_CLASS } from '@/shared/components/ScrollableTable';
import TableFooter from '@/shared/components/TableFooter';
import SortableTh, { useSort } from '@/shared/components/SortableTh';
import { ExportExcellButton, PrintPdfButton } from '@/shared/components/Tombol';
import { cetakHtml } from '@/shared/lib/print-html';
import DetailSheet from '@/shared/components/DetailSheet';
import { detailNav, useDetailParam } from '@/shared/hooks/useDetailParam';
import { LABEL } from '@/shared/components/form-styles';
import { formatDate } from '@/shared/lib/format-date';
import { cn } from '@/lib/utils';
import { pin, PIN_TINT, ROW_IGNORE, TABLE, TD, TH, THEAD, TR } from '@/shared/components/table-styles';

const W = { no: 56, spk: 170, barang: 260, penerima: 260, tanggal: 140, jumlah: 110 };
import SelectField from '@/shared/components/SelectField';
import PageTitle from '@/shared/components/PageTitle';

const RECIPIENT_LABEL: Record<RecipientType, string> = {
    PRODUKSI: 'Tukang / Produksi',
    KLIEN: 'Klien',
    INTERNAL: 'Stok / Internal',
};


function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div className="flex items-start justify-between gap-4 py-2.5 border-b border-gray-100 last:border-b-0">
            <span className="text-gray-500 shrink-0">{label}</span>
            <div className="text-right">{children}</div>
        </div>
    );
}

export default function LaporanBarangKeluar() {
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [filterPenerima, setFilterPenerima] = useState<'ALL' | RecipientType>('ALL');
    const [startDate, setStartDate] = useState<string>(monthStart());
    const [endDate, setEndDate] = useState<string>(todayIso());

    const [actionError, setActionError] = useState('');
    const [exporting, setExporting] = useState(false);

    const filters = {
        q: searchQuery || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        recipientType: filterPenerima === 'ALL' ? undefined : filterPenerima,
    };

    const { sort, toggle, params: sortParams } = useSort();
    const filterKey = JSON.stringify({ ...filters, ...sortParams });

    const { data: report, loading, error, reload } = useApiData(
        () => fetchAllPagesResult((page, pageSize) => getOutboundReport({ ...filters, ...sortParams, page, pageSize })),
        `${filterKey}|all`,
        'Gagal memuat laporan barang keluar.',
    );

    const handleExport = async () => {
        setExporting(true);
        setActionError('');
        try {
            await exportOutboundReport(filters);
        } catch (err) {
            setActionError(err instanceof ApiError ? err.message : 'Gagal mengekspor laporan.');
        } finally {
            setExporting(false);
        }
    };

    const handlePrintPdf = async () => {
        setActionError('');

        const penerimaText = filterPenerima === 'ALL' ? 'Semua Penerima' : RECIPIENT_LABEL[filterPenerima];
        const periodeText = `${startDate ? formatDate(startDate) : '-'} s/d ${endDate ? formatDate(endDate) : '-'}`;

        const bodyRows = tableRows.map(({ trx, line, no, firstLine }) => {
            const barang =
                escapeHtml(line.itemName) +
                `<div class="sub">${escapeHtml(line.itemCode ?? '-')}${line.locationCode ? ` (${escapeHtml(line.locationCode)})` : ''
                }</div>`;
            const penerima =
                escapeHtml(RECIPIENT_LABEL[trx.recipientType]) +
                `<div class="sub">${escapeHtml(trx.clientName)}${line.pic ? ` - PIC ${escapeHtml(line.pic)}` : ''
                }</div>`;

            return `
            <tr>
                ${firstLine ? `<td class="center" rowspan="${trx.lines.length}">${no}</td>` : ''}
                <td>${barang}</td>
                <td>${penerima}</td>
                <td>${escapeHtml(trx.spk)}</td>
                <td class="center">${escapeHtml(formatDate(trx.date))}</td>
                <td class="center">${line.qty.toLocaleString('id-ID')}</td>
            </tr>`;
        }).join('');

        const emptyRow = `<tr><td colspan="7" class="center">Tidak ada data barang keluar.</td></tr>`;

        const html = `<!doctype html>
            <html>
            <head>
                <title>Rekap Barang Keluar</title>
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
                .sub { font-size: 10px; color: #555; }
                </style>
            </head>
            <body>
                <h1>Rekap Barang Keluar</h1>
                <p class="meta">Periode: ${escapeHtml(periodeText)} &nbsp;|&nbsp; Penerima: ${escapeHtml(penerimaText)}${searchQuery ? ` &nbsp;|&nbsp; Pencarian: ${escapeHtml(searchQuery)}` : ''
            }</p>
                <p class="summary">
                <span><b>Total:</b> ${rows.length.toLocaleString('id-ID')} Transaksi / ${totalQty.toLocaleString('id-ID')} Qty</span>
                </p>
                <table>
                <thead>
                    <tr>
                    <th class="center">No</th>
                    <th>Informasi Barang</th>
                    <th>Tujuan / Penerima</th>
                    <th>SPK</th>
                    <th class="center">Tanggal</th>
                    <th class="center">Jumlah</th>
                    </tr>
                </thead>
                <tbody>${tableRows.length ? bodyRows : emptyRow}</tbody>
                </table>
            </body>
            </html>`;
        try {
          await cetakHtml(html, 'rekap barang keluar');
        } catch (err) {
          setActionError(err instanceof Error ? err.message : 'Gagal mencetak PDF.');
        }
    };

    const rows = report?.rows ?? [];
    // report.summary ignores the recipient filter, report.total follows every filter, so the card uses total.
    const totalTransaksi = report?.total ?? 0;
    // The table shows one row per item line, the API returns one row per transaction.
    const totalQty = rows.reduce((sum, trx) => sum + trx.lines.reduce((s, l) => s + l.qty, 0), 0);
    const tableRows = rows.flatMap((trx, trxIndex) =>
        trx.lines.map((line, lineIndex) => ({
            trx,
            line,
            no: trxIndex + 1,
            firstLine: lineIndex === 0,
        })),
    );

    const detail = useDetailParam();
    const nav = detailNav(rows, (r) => r.id, detail.detailId);
    // Saat daftar dimuat ulang (mis. setelah pembatalan), panel tetap menampilkan transaksi terakhir.
    const [lastRow, setLastRow] = useState<OutboundRow | null>(null);
    if (nav.row && nav.row !== lastRow) setLastRow(nav.row);
    const selectedDetail = detail.detailId !== null && String(lastRow?.id) === detail.detailId ? lastRow : null;

    const widths = [W.no, W.spk, W.barang, W.penerima, W.tanggal, W.jumlah];
    const P = (i: number, head = false) => pin(widths, i, 2, 0, head);
    const at = (i: number, cls = '', head = false) => ({ className: cn(cls, P(i, head).className), style: P(i, head).style });

    return (
        <div className="-m-4 md:-m-6 flex flex-col animate-in fade-in duration-500">
            <PageTitle title="Rekap barang keluar" description="Arsip pencatatan riwayat pengeluaran fisik barang dari gudang." />

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 px-6 py-4 border-b border-gray-100">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-primary-tint text-primary flex items-center justify-center shrink-0">
                        <PackageMinus className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                        <p className="text-xs font-semibold text-gray-500">Total Barang Keluar</p>
                        <p className="text-lg font-bold text-gray-900 mt-0.5 tabular-nums">{totalTransaksi.toLocaleString('id-ID')} Transaksi</p>
                        <p className="text-xs text-gray-400 mt-0.5">Sesuai filter yang aktif</p>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                        <Layers className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                        <p className="text-xs font-semibold text-gray-500">Total Volume Keluar</p>
                        <p className="text-lg font-bold text-gray-900 mt-0.5 tabular-nums">{totalQty.toLocaleString('id-ID')} Qty</p>
                        <p className="text-xs text-gray-400 mt-0.5">Akumulasi qty dari transaksi terfilter</p>
                    </div>
                </div>
            </div>

            <div className="flex flex-col">
                <div className="px-6 py-3 border-b border-gray-100 flex flex-wrap items-end justify-between gap-3 print:hidden">
                    <div className="flex flex-wrap gap-3 items-end">
                        <div>
                            <label className={LABEL}>Pencarian</label>
                            <div className="relative flex items-center w-64">
                                <Search className="w-4 h-4 text-gray-400 absolute left-3 pointer-events-none" />
                                <input
                                    type="text"
                                    placeholder="Cari Client, SPK, Item, atau Penerima"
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

                        <div>
                            <label className={LABEL}>Tujuan / Penerima</label>
                            <SelectField
                                aria-label="Tujuan / Penerima"
                                className="h-9 w-52"
                                value={filterPenerima}
                                onValueChange={(v) => setFilterPenerima(v as 'ALL' | RecipientType)}
                                options={[
                                    { value: 'ALL', label: 'Semua Penerima' },
                                    { value: 'PRODUKSI', label: 'Tukang / Produksi' },
                                    { value: 'KLIEN', label: 'Klien' },
                                    { value: 'INTERNAL', label: 'Stok / Internal' },
                                ]}
                            />
                        </div>

                        <div>
                            <label className={LABEL}>Periode Tanggal</label>
                            <div className="flex items-center gap-2">
                                <DatePicker aria-label="Dari tanggal" value={startDate} onChange={setStartDate} />
                                <span className="text-xs text-gray-400 font-medium">s/d</span>
                                <DatePicker aria-label="Sampai tanggal" value={endDate} onChange={setEndDate} />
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

                <ScrollableTable ariaLabel="Tabel rekap barang keluar" reserve={40}>
                <table className={cn(TABLE, 'whitespace-nowrap')}>
                    <thead className={`${STICKY_HEAD_CLASS} ${THEAD}`}>
                        <tr>
                            <th scope="col" {...at(0, TH, true)}>No</th>
                            <SortableTh label="SPK" sortKey="spk" sort={sort} onSort={toggle} align="left" {...at(1, TH, true)} />
                            <th scope="col" {...at(2, cn(TH, 'text-left'), true)}>Informasi Barang</th>
                            <SortableTh label="Tujuan / Penerima" sortKey="clientName" sort={sort} onSort={toggle} align="left" {...at(3, TH, true)} />
                            <SortableTh label="Tanggal" sortKey="date" sort={sort} onSort={toggle} align="left" {...at(4, TH, true)} />
                            <th scope="col" {...at(5, cn(TH, 'text-right'), true)}>Jumlah</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr>
                                <td colSpan={6} className="px-4 py-12 text-center text-gray-500">
                                    <div className="flex items-center justify-center gap-2.5">
                                        <Loader2 className="w-5 h-5 animate-spin text-primary" />
                                        <span>Memuat data laporan barang keluar...</span>
                                    </div>
                                </td>
                            </tr>
                        ) : error ? (
                            <tr>
                                <td colSpan={6} className="px-4 py-12 text-center text-red-500">
                                    <div className="flex flex-col items-center justify-center gap-2">
                                        <AlertCircle className="w-6 h-6 text-red-500" />
                                        <span className="font-semibold">{error}</span>
                                    </div>
                                </td>
                            </tr>
                        ) : tableRows.length === 0 ? (
                            <tr>
                                <td colSpan={6} className="px-4 py-14 text-center">
                                    <div className="flex flex-col items-center justify-center gap-2">
                                        <div className="w-12 h-12 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center">
                                            <Inbox className="w-6 h-6" />
                                        </div>
                                        <p className="text-sm font-medium text-gray-700">Tidak ada data barang keluar ditemukan.</p>
                                        <p className="text-xs text-gray-400">Coba ubah periode tanggal, penerima, atau kata kunci pencarian.</p>
                                    </div>
                                </td>
                            </tr>
                        ) : (
                            // Baris barang sudah tampil semua, jadi klik baris mana pun membuka panel transaksinya.
                            tableRows.map(({ trx, line, no, firstLine }, index) => (
                                <tr
                                    key={`${trx.id}-${index}`}
                                    className={cn(TR, 'cursor-pointer', String(trx.id) === detail.detailId && `${PIN_TINT} shadow-[inset_3px_0_0_var(--primary)]`)}
                                    tabIndex={0}
                                    onClick={(event) => {
                                        if (!event.currentTarget.contains(event.target as Node) || (event.target as Element).closest(ROW_IGNORE)) return;
                                        detail.openDetail(trx.id);
                                    }}
                                    onKeyDown={(event) => {
                                        if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
                                        event.preventDefault();
                                        detail.openDetail(trx.id);
                                    }}
                                >
                                    {firstLine && (
                                        <td rowSpan={trx.lines.length} {...at(0, cn(TD, 'text-gray-500 align-top'))}>{no}</td>
                                    )}
                                    <td {...at(1, cn(TD, 'font-mono font-semibold text-primary'))}>{trx.spk}{firstLine && <span className="block"><BadgeDibatalkan row={trx} /></span>}</td>
                                    <td {...at(2, TD)}>
                                        <span className="font-medium text-gray-900">{line.itemName}</span>
                                        <span className="block text-xs font-mono text-gray-400 mt-0.5">
                                            {line.itemCode ?? '-'}{line.locationCode ? ` (${line.locationCode})` : ''}
                                        </span>
                                    </td>
                                    <td {...at(3, TD)}>
                                        <span className="font-medium text-gray-900">{RECIPIENT_LABEL[trx.recipientType]}</span>
                                        <span className="block text-xs text-gray-400 mt-0.5">{trx.clientName}{line.pic ? ` - PIC ${line.pic}` : ''}</span>
                                    </td>
                                    <td {...at(4, cn(TD, 'text-gray-700'))}>{formatDate(trx.date)}</td>
                                    <td {...at(5, cn(TD, 'text-right font-bold text-gray-900 tabular-nums'))}>{line.qty.toLocaleString('id-ID')}</td>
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
                    title={selectedDetail.spk}
                    subtitle="Detail Pengeluaran Barang"
                    position={nav.index >= 0 ? { index: nav.index, total: rows.length } : undefined}
                    onPrev={nav.prev ? () => detail.setDetail(nav.prev!.id) : undefined}
                    onNext={nav.next ? () => detail.setDetail(nav.next!.id) : undefined}
                    footer={
                        <div className="flex flex-wrap items-center justify-end gap-2">
                            <BatalkanTransaksi
                                row={selectedDetail}
                                cancel={cancelOutbound}
                                label="barang keluar"
                                onDone={(updated) => { setLastRow(updated); reload(); }}
                            />
                        </div>
                    }
                >
                    <InfoPembatalan row={selectedDetail} />
                    <div className="text-sm">
                        <DetailRow label="SPK">
                            <span className="font-mono font-bold text-blue-600">{selectedDetail.spk}</span>
                        </DetailRow>
                        <DetailRow label="Tanggal">
                            <span className="font-medium text-gray-800">{formatDate(selectedDetail.date)}</span>
                        </DetailRow>
                        <DetailRow label="Client / Item">
                            <span className="font-medium text-gray-800">{selectedDetail.clientName} / {selectedDetail.itemName}</span>
                        </DetailRow>
                        <DetailRow label="Tujuan / Penerima">
                            <span className="font-medium text-gray-800">{RECIPIENT_LABEL[selectedDetail.recipientType]}</span>
                        </DetailRow>
                        <div className="pt-3">
                            <span className="text-gray-500 block mb-1.5">Barang</span>
                            <ul className="bg-gray-50 p-3 rounded-xl border border-gray-100 text-xs text-gray-700 space-y-1.5">
                                {selectedDetail.lines.map((line, i) => (
                                    <li key={i} className="flex justify-between gap-2">
                                        <span>{line.itemCode ? `${line.itemCode} - ` : ''}{line.itemName}{line.locationCode ? ` (${line.locationCode})` : ''}</span>
                                        <span className="font-semibold whitespace-nowrap tabular-nums">{line.qty.toLocaleString('id-ID')} - PIC {line.pic}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                        {selectedDetail.notes && (
                            <div className="pt-3">
                                <span className="text-gray-500 block mb-1.5">Catatan</span>
                                <p className="bg-gray-50 p-3 rounded-xl border border-gray-100 text-xs text-gray-700 leading-relaxed">{selectedDetail.notes}</p>
                            </div>
                        )}
                    </div>
                </DetailSheet>
            )}
        </div>
    )
}
