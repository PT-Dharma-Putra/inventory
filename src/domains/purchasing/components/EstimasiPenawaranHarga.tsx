"use client"

import { useCan } from "@/domains/auth/user-context";
import { listPenawaran } from "@/domains/ppic/api";
import { estimasiPenawaranPath, penawaranBasePath, STATUS_UI } from "@/domains/ppic/data/penawaran-harga";
import { countActiveFilters, emptyBarangFilters } from "@/domains/inventory/components/BarangFilterPanel";
import DataTable from "@/shared/components/DataTable";
import { Button, buttonVariants } from "@/components/ui/button";
import DateFilter from "@/shared/components/DateFilter";
import Pagination from "@/shared/components/Pagination";
import { ExportExcellButton } from "@/shared/components/Tombol";
import { downloadCsv } from "@/shared/lib/csv";
import { useApiData } from "@/shared/lib/use-api-data";
import { Filter, Plus, Search } from "lucide-react"
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";



export default function EstimasiPenawaranHarga() {
    const canCreate = useCan("penawaran-harga.create");
    const [searchQuery, setSearchQuery] = useState('');
    const [showFilter, setShowFilter] = useState(false);
    const [filters] = useState(emptyBarangFilters);
    const [filterDay, setFilterDay] = useState("");
    const [filterMonth, setFilterMonth] = useState("");
    const [filterYear, setFilterYear] = useState("");
    const filterKey = searchQuery.trim();
    const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
    const page = pageState.key === filterKey ? pageState.page : 1;
    const base = penawaranBasePath(usePathname());
    const setPage = (next: number) => setPageState({ key: filterKey, page: next });

    const { data: result, loading, error } = useApiData(
        () => listPenawaran({ page, pageSize: 20, search: filterKey || undefined }),
        `${filterKey}|${page}`,
        'Gagal memuat penawaran harga.',
    );
    const filteredData = result?.rows ?? [];
    const total = result?.total ?? 0;

    const handleExportCSV = () => {
        const rows: unknown[][] = [['No', 'No. Order', 'Nama Client', 'Status']];
        filteredData.forEach((item, index) => rows.push([(page - 1) * 20 + index + 1, item.noOrder, item.namaClient, STATUS_UI[item.status]]));
        downloadCsv(`Penawaran_Harga_halaman-${page}.csv`, rows);
    };
    return (
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
            <div className="flex items-center gap-3 mb-4">
                <h1 className="text-xl font-extrabold text-black tracking-wide uppercase">ESTIMASI PENAWARAN HARGA PEMBELIAN</h1>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                <div className="p-5 border-b border-gray-100 bg-gray-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="relative w-full max-w-md mb-2">
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            maxLength={100}
                            placeholder="Cari"
                            aria-label="Cari pembelian"
                            className="w-full pl-3 pr-10 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 bg-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
                        />
                        <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-800 pointer-events-none" />
                    </div>

                    <div className="flex items-center gap-2">
                        <ExportExcellButton onClick={handleExportCSV} disabled={loading || filteredData.length === 0} />
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setShowFilter((v) => !v)}
                            aria-expanded={showFilter}
                            className={showFilter || countActiveFilters(filters) > 0 ? 'border-primary bg-primary-tint text-primary' : undefined}
                        >
                            <Filter className="w-4 h-4" />
                            <span>Filter{countActiveFilters(filters) > 0 ? ` (${countActiveFilters(filters)})` : ''}</span>
                        </Button>
                        {canCreate && (
                            <Link
                                href="/dashboard/purchasing/transaksi/penawaran-harga/baru"
                                className={buttonVariants()}
                            >
                                <Plus className="w-4 h-4" />
                                Buat Penawaran Baru
                            </Link>
                        )}
                    </div>
                </div>

                {showFilter && (
                    <DateFilter
                        day={filterDay}
                        month={filterMonth}
                        year={filterYear}
                        onDayChange={setFilterDay}
                        onMonthChange={setFilterMonth}
                        onYearChange={setFilterYear}
                        onReset={() => { setFilterDay(''); setFilterMonth(''); setFilterYear(''); }}
                    />
                )}

                {error && (
                    <div className="mx-5 mt-5 p-3 bg-red-50 text-red-600 text-sm rounded-lg">{error}</div>
                )}

                <div className="overflow-x-auto">
                    <DataTable
                        rows={filteredData}
                        rowKey={(item) => item.id}
                        loading={loading}
                        empty="Belum ada data Penawaran."
                        columns={[
                            { key: 'no', label: 'No', className: 'text-gray-500', render: (item) => (page - 1) * 20 + filteredData.indexOf(item) + 1 },
                            { key: 'noOrder', label: 'No. Order', className: 'font-bold text-gray-900', render: (item) => item.noOrder },
                            { key: 'namaClient', label: 'Nama Client', className: 'font-bold text-gray-900', render: (item) => item.namaClient },
                            { key: 'status', label: 'Status', className: 'font-bold text-gray-900', render: (item) => STATUS_UI[item.status] },
                            { key: 'aksi', label: 'Aksi', render: (item) => (
                                <Link href={estimasiPenawaranPath(item.id, base)} className={buttonVariants({ size: 'xs' })}>
                                    Detail
                                </Link>
                            ) },
                        ]}
                    />
                </div>
                <Pagination page={page} pageSize={20} total={total} onPageChange={setPage} />
            </div>
        </div>
    )
}