"use client";

import DatePicker from '@/shared/components/DatePicker';
import { escapeHtml } from '@/shared/lib/escape-html';
import React, { useState } from 'react';
import { Search, Loader2, AlertCircle, Inbox, X } from 'lucide-react';
import { exportRequestsReport, getMaterialRequest, getRequestsReport } from '@/domains/inventory/api';
import { monthStart, todayIso } from '@/domains/inventory/date';
import type { MaterialRequestStatus } from '@/domains/inventory/types';
import { ApiError } from '@/shared/lib/api-client';
import { useApiData } from '@/shared/lib/use-api-data';
import Pagination from '@/shared/components/Pagination';
import StatusBadge from '@/shared/components/StatusBadge';
import { REQUEST_STATUS as STATUS_LABEL } from '@/domains/inventory/status';
import { ExportExcellButton, PrintPdfButton } from '@/shared/components/Tombol';
import SortableTh, { useSort } from '@/shared/components/SortableTh';
import { cetakHtml } from '@/shared/lib/print-html';
import DetailSheet from '@/shared/components/DetailSheet';
import { detailNav, useDetailParam } from '@/shared/hooks/useDetailParam';
import { LABEL } from '@/shared/components/form-styles';
import ScrollableTable, { STICKY_HEAD_CLASS } from '@/shared/components/ScrollableTable';
import { formatDate } from '@/shared/lib/format-date';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { pin, PIN_TINT, ROW_IGNORE, TABLE, TD, TH, THEAD, TR } from '@/shared/components/table-styles';

// Centang baris tersembunyi sampai baris di-hover/fokus; semua tampil begitu ada yang terpilih.
const REVEAL = 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100';
const W = { check: 40, no: 56, spk: 170, tanggal: 140, klien: 200, item: 200, group: 140, status: 160 };
import SelectField from '@/shared/components/SelectField';
import PageTitle from '@/shared/components/PageTitle';

const PAGE_SIZE = 20;

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div className="flex items-start justify-between gap-4 py-2.5 border-b border-gray-100 last:border-b-0">
            <span className="text-gray-500 shrink-0">{label}</span>
            <div className="text-right">{children}</div>
        </div>
    );
}


export default function RekapPermintaan(){
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [filterStatus, setFilterStatus] = useState<'ALL' | MaterialRequestStatus>('ALL');
    const [startDate, setStartDate] = useState<string>(monthStart());
    const [endDate, setEndDate] = useState<string>(todayIso());
    const [actionError, setActionError] = useState('');
    const [exporting, setExporting] = useState(false);

    const filters = {
        q: searchQuery || undefined,
        status: filterStatus === 'ALL' ? undefined : filterStatus,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
    };

    const { sort, toggle, params: sortParams } = useSort();
    // a filter or sort change starts again from page 1
    const filterKey = JSON.stringify({ ...filters, ...sortParams });
    const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
    const page = pageState.key === filterKey ? pageState.page : 1;
    // Selection belongs to one filters+page view; any change of either drops it.
    const viewKey = `${filterKey}|${page}`;
    const [selState, setSelState] = useState<{ key: string; ids: Set<number> }>({ key: viewKey, ids: new Set() });
    const selected = selState.key === viewKey ? selState.ids : new Set<number>();
    const setSelected = (ids: Set<number>) => setSelState({ key: viewKey, ids });
    const { data: report, loading, error } = useApiData(
        () => getRequestsReport({ ...filters, ...sortParams, page, pageSize: PAGE_SIZE }),
        `${filterKey}|${page}`,
        'Gagal memuat rekap permintaan.',
    );

    const rows = report?.rows ?? [];
    const allSelected = rows.length > 0 && rows.every((r) => selected.has(r.id));
    const anySelected = selected.size > 0;

    const toggleRow = (id: number) =>
        setSelected((() => {
            const next = new Set(selected);
            if (next.has(id)) next.delete(id); else next.add(id);
            return next;
        })());

    const toggleAll = () => setSelected(allSelected ? new Set() : new Set(rows.map((r) => r.id)));

    // Rows ticked -> export only those; nothing ticked -> export everything matching the filters.
    const handleExport = async () => {
        setExporting(true);
        setActionError('');
        try {
            await exportRequestsReport(anySelected ? { ids: [...selected] } : filters);
        } catch (err) {
            setActionError(err instanceof ApiError ? err.message : 'Gagal mengekspor rekap permintaan.');
        } finally {
            setExporting(false);
        }
    };

    const handlePrintPdf = async () => {
        setActionError('');

        const rowsToPrint = anySelected ? rows.filter((r) => selected.has(r.id)) : rows;
        const statusText = filterStatus === 'ALL' ? 'Semua Status' : STATUS_LABEL[filterStatus].label;
        const periodeText = `${startDate ? formatDate(startDate) : '-'} s/d ${endDate ? formatDate(endDate) : '-'}`;

        const bodyRows = rowsToPrint.map((item) => `
            <tr>
            <td class="center">${(page - 1) * PAGE_SIZE + rows.indexOf(item) + 1}</td>
            <td>${escapeHtml(formatDate(item.requestDate))}</td>
            <td>${escapeHtml(item.spk)}</td>
            <td>${escapeHtml(item.clientName)}</td>
            <td>${escapeHtml(String(item.productionItem))}<div class="sub">${item.lineCount} barang</div></td>
            <td class="center">${escapeHtml(String(item.toolGroup))}</td>
            <td class="center">${escapeHtml(STATUS_LABEL[item.status].label)}</td>
            </tr>`).join('');

        const emptyRow = `<tr><td colspan="7" class="center">Tidak ada data permintaan.</td></tr>`;

        const html = `<!doctype html>
            <html>
            <head>
                <title>Rekap Permintaan</title>
                <style>
                @page { size: A4 landscape; margin: 12mm; }
                body { font-family: Arial, sans-serif; color: #111; }
                h1 { font-size: 18px; margin: 0 0 4px; text-transform: uppercase; }
                .meta { font-size: 12px; margin: 0 0 12px; color: #444; }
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
                <h1>Rekap Permintaan</h1>
                <p class="meta">Periode: ${escapeHtml(periodeText)} &nbsp;|&nbsp; Status: ${escapeHtml(statusText)}${
                searchQuery ? ` &nbsp;|&nbsp; Pencarian: ${escapeHtml(searchQuery)}` : ''
                }${anySelected ? ` &nbsp;|&nbsp; ${rowsToPrint.length} baris dipilih` : ''}</p>
                <table>
                <thead>
                    <tr>
                    <th class="center">No</th>
                    <th>Tgl Permintaan</th>
                    <th>SPK</th>
                    <th>Nama Klien</th>
                    <th>Item Produksi</th>
                    <th class="center">Group Tukang</th>
                    <th class="center">Status</th>
                    </tr>
                </thead>
                <tbody>${rowsToPrint.length ? bodyRows : emptyRow}</tbody>
                </table>
            </body>
            </html>`;
        try {
          await cetakHtml(html, 'rekap permintaan');
        } catch (err) {
          setActionError(err instanceof Error ? err.message : 'Gagal mencetak PDF.');
        }
        };

    const detail = useDetailParam();
    const nav = detailNav(rows, (r) => r.id, detail.detailId);
    // Rincian lengkap (barang diminta) diambil per permintaan yang dibuka; daftar tidak membawanya.
    const { data: detailData, loading: detailLoading, error: detailError } = useApiData(
        () => detail.detailId !== null ? getMaterialRequest(Number(detail.detailId)) : Promise.resolve(null),
        `rekap-permintaan-detail:${detail.detailId}`,
        'Gagal memuat detail permintaan.',
    );
    const widths = [W.check, W.no, W.spk, W.tanggal, W.klien, W.item, W.group, W.status];
    const P = (i: number, head = false) => pin(widths, i, 3, 0, head);
    const at = (i: number, cls = '', head = false) => ({ className: cn(cls, P(i, head).className), style: P(i, head).style });

    return (
        <div className="-m-4 md:-m-6 flex flex-col animate-in fade-in duration-500">
            <PageTitle title="Rekap permintaan" description="Kelola pengajuan permintaan pengeluaran bahan &amp; barang dari gudang." />

            <div className="flex flex-col">
                <div className="px-6 py-3 border-b border-gray-100 flex flex-wrap items-end justify-between gap-3 print:hidden">
                    <div className="flex flex-wrap gap-3 items-end">
                        <div>
                            <label className={LABEL}>Cari Permintaan</label>
                            <div className="relative flex items-center w-64 sm:w-72">
                                <Search className="w-4 h-4 text-gray-400 absolute left-3 pointer-events-none" />
                                <input
                                    type="text"
                                    placeholder="Cari SPK, Proyek, Tukang"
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
                            <label className={LABEL}>Status Permintaan</label>
                            <SelectField
                                aria-label="Status Permintaan"
                                className="h-9 w-48"
                                value={filterStatus}
                                onValueChange={(v) => setFilterStatus(v as 'ALL' | MaterialRequestStatus)}
                                options={[
                                    { value: 'ALL', label: 'Semua Status' },
                                    { value: 'SELESAI', label: 'Selesai' },
                                    { value: 'PROSES', label: 'Menunggu Proses' },
                                    { value: 'PENDING', label: 'Menunggu PPIC' },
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

                    <div className="flex flex-wrap items-center gap-1 shrink-0">
                        {anySelected && (
                            <Button type="button" onClick={() => setSelected(new Set())} variant="outline" size="sm">
                                {selected.size} dipilih · Reset
                            </Button>
                        )}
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

                <ScrollableTable ariaLabel="Tabel rekap permintaan" reserve={96}>
                    <table className={cn(TABLE, 'whitespace-nowrap')}>
                        <thead className={`${STICKY_HEAD_CLASS} ${THEAD}`}>
                            <tr>
                                <th scope="col" {...at(0, cn(TH, 'print:hidden'), true)}>
                                    <input type="checkbox" aria-label="Pilih semua permintaan" checked={allSelected} onChange={toggleAll} className="w-4 h-4 accent-primary rounded cursor-pointer" />
                                </th>
                                <th scope="col" {...at(1, TH, true)}>No</th>
                                <SortableTh label="SPK" sortKey="spk" sort={sort} onSort={toggle} align="left" {...at(2, TH, true)} />
                                <SortableTh label="Tgl Permintaan" sortKey="requestDate" sort={sort} onSort={toggle} align="left" {...at(3, TH, true)} />
                                <SortableTh label="Nama Klien" sortKey="clientName" sort={sort} onSort={toggle} align="left" {...at(4, TH, true)} />
                                <SortableTh label="Item Produksi" sortKey="productionItem" sort={sort} onSort={toggle} align="left" {...at(5, TH, true)} />
                                <SortableTh label="Group Tukang" sortKey="toolGroup" sort={sort} onSort={toggle} align="left" {...at(6, TH, true)} />
                                <SortableTh label="Status" sortKey="status" sort={sort} onSort={toggle} align="left" {...at(7, TH, true)} />
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                            <tr>
                                <td colSpan={8} className="px-4 py-12 text-center text-gray-500">
                                <div className="flex items-center justify-center gap-2.5">
                                    <Loader2 className="w-5 h-5 animate-spin text-primary" />
                                    <span>Memuat data rekap permintaan...</span>
                                </div>
                                </td>
                            </tr>
                            ) : error ? (
                            <tr>
                                <td colSpan={8} className="px-4 py-12 text-center text-red-500">
                                <div className="flex flex-col items-center justify-center gap-2">
                                    <AlertCircle className="w-6 h-6 text-red-500" />
                                    <span className="font-semibold">{error}</span>
                                </div>
                                </td>
                            </tr>
                            ) : rows.length === 0 ? (
                            <tr>
                                <td colSpan={8} className="px-4 py-14 text-center">
                                    <div className="flex flex-col items-center justify-center gap-2">
                                        <div className="w-12 h-12 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center">
                                            <Inbox className="w-6 h-6" />
                                        </div>
                                        <p className="text-sm font-medium text-gray-700">Tidak ada data permintaan ditemukan.</p>
                                        <p className="text-xs text-gray-400">Coba ubah periode tanggal, status, atau kata kunci pencarian.</p>
                                    </div>
                                </td>
                            </tr>
                            ) : (
                            rows.map((item, index) => (
                                <tr
                                    key={item.id}
                                    className={cn(TR, 'group cursor-pointer', selected.has(item.id) && PIN_TINT, String(item.id) === detail.detailId && `${PIN_TINT} shadow-[inset_3px_0_0_var(--primary)]`, anySelected && !selected.has(item.id) && 'print:hidden')}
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
                                <td {...at(0, cn(TD, 'print:hidden'))}>
                                    <input
                                        type="checkbox"
                                        aria-label={`Pilih ${item.spk}`}
                                        checked={selected.has(item.id)}
                                        onChange={() => toggleRow(item.id)}
                                        className={cn('w-4 h-4 accent-primary rounded cursor-pointer', !anySelected && REVEAL)}
                                    />
                                </td>
                                <td {...at(1, cn(TD, 'text-gray-500'))}>{(page - 1) * PAGE_SIZE + index + 1}</td>
                                <td {...at(2, cn(TD, 'font-mono font-semibold text-primary'))}>{item.spk}</td>
                                <td {...at(3, cn(TD, 'text-gray-700 font-medium'))}>{formatDate(item.requestDate)}</td>
                                <td {...at(4, cn(TD, 'font-medium text-gray-900'))}>{item.clientName}</td>
                                <td {...at(5, cn(TD, 'text-gray-700'))}>
                                    {item.productionItem}
                                    <span className="block text-xs text-gray-400 mt-0.5">{item.lineCount} barang</span>
                                </td>
                                <td {...at(6, cn(TD, 'text-gray-700'))}>{item.toolGroup}</td>
                                <td {...at(7, TD)}>
                                    <StatusBadge tone={STATUS_LABEL[item.status].tone}>{STATUS_LABEL[item.status].label}</StatusBadge>
                                </td>
                                </tr>
                            ))
                            )}
                        </tbody>
                    </table>
                </ScrollableTable>

                <div className="print:hidden">
                    <Pagination page={page} pageSize={PAGE_SIZE} total={report?.total ?? 0} onPageChange={(next) => setPageState({ key: filterKey, page: next })} />
                </div>
            </div>

            {detail.detailId !== null && nav.row && (
                <DetailSheet
                    open
                    onOpenChange={(open) => { if (!open) detail.closeDetail(); }}
                    title={nav.row.spk}
                    subtitle="Detail Permintaan"
                    position={{ index: nav.index, total: rows.length }}
                    onPrev={nav.prev ? () => detail.setDetail(nav.prev!.id) : undefined}
                    onNext={nav.next ? () => detail.setDetail(nav.next!.id) : undefined}
                >
                    {detailLoading && <p role="status" className="text-gray-500">Memuat detail permintaan...</p>}
                    {!detailLoading && detailError && <p role="alert" className="text-red-600">{detailError}</p>}
                    {!detailLoading && !detailError && detailData && (
                    <div className="text-sm">
                        <DetailRow label="SPK">
                            <span className="font-mono font-bold text-blue-600">{detailData.spk}</span>
                        </DetailRow>
                        <DetailRow label="Tgl Permintaan">
                            <span className="font-medium text-gray-800">{formatDate(detailData.requestDate)}</span>
                        </DetailRow>
                        <DetailRow label="Klien / Item Produksi">
                            <span className="font-medium text-gray-800">{detailData.clientName} / {detailData.productionItem}</span>
                        </DetailRow>
                        <DetailRow label="Group Tukang">
                            <span className="font-medium text-gray-800">{detailData.toolGroup}</span>
                        </DetailRow>
                        <DetailRow label="Status">
                            <StatusBadge tone={STATUS_LABEL[detailData.status].tone}>{STATUS_LABEL[detailData.status].label}</StatusBadge>
                        </DetailRow>
                        <div className="pt-3">
                            <span className="text-gray-500 block mb-1.5">Barang diminta</span>
                            <ul className="bg-gray-50 p-3 rounded-xl border border-gray-100 text-xs text-gray-700 space-y-1.5">
                                {detailData.lines.map((line) => (
                                    <li key={line.itemId} className="flex justify-between gap-2">
                                        <span>{line.itemCode ? `${line.itemCode} - ` : ''}{line.itemName}{line.locationCode ? ` (${line.locationCode})` : ''}</span>
                                        <span className="font-semibold whitespace-nowrap tabular-nums">{line.qty.toLocaleString('id-ID')} {line.unit}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                        {detailData.notes && (
                            <div className="pt-3">
                                <span className="text-gray-500 block mb-1.5">Catatan</span>
                                <p className="bg-gray-50 p-3 rounded-xl border border-gray-100 text-xs text-gray-700 leading-relaxed">{detailData.notes}</p>
                            </div>
                        )}
                    </div>
                    )}
                </DetailSheet>
            )}
        </div>
    )
}
