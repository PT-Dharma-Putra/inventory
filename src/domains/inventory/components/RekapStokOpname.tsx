"use client";

import DatePicker from '@/shared/components/DatePicker';
import React, { useState } from "react";
import { Search, Loader2, Eye, AlertCircle, ClipboardList, X } from "lucide-react";
import { listStockOpname } from "@/domains/inventory/api";
import { useApiData } from "@/shared/lib/use-api-data";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Pagination from "@/shared/components/Pagination";
import SortableTh, { useSort } from "@/shared/components/SortableTh";
import { formatDateTime } from "@/shared/lib/format-date";
import StatusBadge from '@/shared/components/StatusBadge';
import { cn } from '@/lib/utils';
import { pin, TABLE, TD, TH, THEAD, TR } from '@/shared/components/table-styles';
import ScrollableTable, { STICKY_HEAD_CLASS } from '@/shared/components/ScrollableTable';

const W = { no: 56, periode: 240, tanggal: 180, auditor: 160, aksi: 112 };
import PageTitle from '@/shared/components/PageTitle';

const PAGE_SIZE = 20;

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

export default function RekapStokOpname() {

    const [searchQuery, setSearchQuery] = useState("");
    const [filterDate, setFilterDate] = useState<string>("");
    const pathname = usePathname();

    // Stock opname is per month, so the date input narrows to that month and year.
    const filters = {
        search: searchQuery || undefined,
        year: filterDate ? Number(filterDate.slice(0, 4)) : undefined,
        month: filterDate ? Number(filterDate.slice(5, 7)) : undefined,
    };

    const { sort, toggle, params: sortParams } = useSort();
    // a filter or sort change starts again from page 1
    const filterKey = JSON.stringify({ ...filters, ...sortParams });
    const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
    const page = pageState.key === filterKey ? pageState.page : 1;
    const setPage = (next: number) => setPageState({ key: filterKey, page: next });

    const { data: report, loading: isLoading, error: errorMessage } = useApiData(
        () => listStockOpname({ ...filters, ...sortParams, page, pageSize: PAGE_SIZE }),
        `${filterKey}|${page}`,
        "Gagal memuat rekap stok opname.",
    );
    const filteredData = report?.rows ?? [];

    const widths = [W.no, W.periode, W.tanggal, W.auditor, W.aksi];
    const P = (i: number, head = false) => pin(widths, i, 2, 1, head);
    const at = (i: number, cls = '', head = false) => ({ className: cn(cls, P(i, head).className), style: P(i, head).style });

    return (
        <div className="-m-4 md:-m-6 flex flex-col animate-in fade-in duration-500">
            <PageTitle title="Rekap stok opname" description="Monitor dan kelola jumlah barang sistem dan fisik." />

            <div className="flex flex-col">
                <div className="px-6 py-3 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3">
                        <div className="relative flex items-center w-64">
                            <Search className="w-4 h-4 text-gray-400 absolute left-3 pointer-events-none" />
                            <input
                                type="text"
                                aria-label="Pencarian"
                                placeholder="Cari Auditor, Nama"
                                value={searchQuery}
                                maxLength={100}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="h-9 w-full rounded-lg border border-gray-200 bg-white pl-9 pr-8 text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    aria-label="Hapus pencarian"
                                    onClick={() => setSearchQuery("")}
                                    className="absolute right-2.5 text-gray-400 hover:text-gray-600"
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            )}
                        </div>
                        <DatePicker aria-label="Tanggal opname" value={filterDate} onChange={setFilterDate} />
                        {filterDate && (
                            <button
                                type="button"
                                onClick={() => setFilterDate("")}
                                className="text-xs font-semibold text-gray-500 hover:text-gray-700 px-2 py-1"
                            >
                                Reset
                            </button>
                        )}
                    </div>

                    <StatusBadge tone="gray">{(report?.total ?? 0).toLocaleString("id-ID")} sesi opname</StatusBadge>
                </div>

                <ScrollableTable ariaLabel="Tabel rekap stok opname" reserve={96}>
                    <table className={cn(TABLE, 'whitespace-nowrap')}>
                        <thead className={`${STICKY_HEAD_CLASS} ${THEAD}`}>
                            <tr>
                                <th scope="col" {...at(0, TH, true)}>No</th>
                                <SortableTh label="Stock Opname" sortKey="period" sort={sort} onSort={toggle} align="left" {...at(1, TH, true)} />
                                <SortableTh label="Tanggal" sortKey="createdAt" sort={sort} onSort={toggle} align="left" {...at(2, TH, true)} />
                                <SortableTh label="Auditor" sortKey="createdBy" sort={sort} onSort={toggle} align="left" {...at(3, TH, true)} />
                                <th scope="col" {...at(4, cn(TH, 'text-center'), true)}>Aksi</th>
                            </tr>
                        </thead>
                        <tbody>
                            {isLoading ? (
                            <tr>
                                <td colSpan={5} className="px-4 py-12 text-center text-gray-500">
                                <div className="flex items-center justify-center gap-2.5">
                                    <Loader2 className="w-5 h-5 animate-spin text-primary" />
                                    <span>Memuat data rekap stok opname...</span>
                                </div>
                                </td>
                            </tr>
                            ) : errorMessage ? (
                            <tr>
                                <td colSpan={5} className="px-4 py-12 text-center text-red-500">
                                <div className="flex flex-col items-center justify-center gap-2">
                                    <AlertCircle className="w-6 h-6 text-red-500" />
                                    <span className="font-semibold">{errorMessage}</span>
                                </div>
                                </td>
                            </tr>
                            ) : filteredData.length === 0 ? (
                            <tr>
                                <td colSpan={5} className="px-4 py-14 text-center">
                                    <div className="flex flex-col items-center justify-center gap-2">
                                        <div className="w-12 h-12 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center">
                                            <ClipboardList className="w-6 h-6" />
                                        </div>
                                        <p className="text-sm font-medium text-gray-700">Tidak ada data stok opname ditemukan.</p>
                                        <p className="text-xs text-gray-400">Coba ubah periode tanggal atau kata kunci pencarian.</p>
                                    </div>
                                </td>
                            </tr>
                        ) : (
                            filteredData.map((item, index) => (
                            <tr key={item.id} className={TR}>
                            <td {...at(0, cn(TD, 'text-gray-500'))}>{(page - 1) * PAGE_SIZE + index + 1}</td>
                            <td {...at(1, cn(TD, 'text-gray-900 font-medium'))}>Stok Opname {BULAN[item.month - 1]} {item.year}</td>
                            <td {...at(2, cn(TD, 'text-gray-600'))}>{formatDateTime(item.createdAt)}</td>
                            <td {...at(3, TD)}>
                                <StatusBadge tone="gray">User #{item.createdBy}</StatusBadge>
                            </td>
                            <td {...at(4, cn(TD, 'text-center'))}>
                                <Link
                                href={`${pathname}/${item.id}`}
                                className="inline-flex items-center justify-center gap-1.5 text-primary hover:text-primary font-medium text-xs bg-primary-tint hover:bg-primary/10 px-3 py-1.5 rounded-lg transition-colors"
                                >
                                <Eye className="h-3.5 w-3.5" />
                                <span>Detail</span>
                                </Link>
                            </td>
                            </tr>
                        ))
                        )}
                        </tbody>
                    </table>
                </ScrollableTable>

                <Pagination page={page} pageSize={PAGE_SIZE} total={report?.total ?? 0} onPageChange={setPage} />
            </div>
        </div>
    )
}
