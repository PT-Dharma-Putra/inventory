"use client"

import { useCan } from "@/domains/auth/user-context";
import { listPenawaran } from "@/domains/ppic/api";
import { estimasiPenawaranPath, penawaranBasePath, STATUS_UI } from "@/domains/ppic/data/penawaran-harga";
import { countActiveFilters, emptyBarangFilters } from "@/domains/inventory/components/BarangFilterPanel";
import DataTable from "@/shared/components/DataTable";
import { buttonVariants } from "@/components/ui/button";
import { FilterToggle } from "@/domains/inventory/components/data-barang/DataBarangToolbar";
import TableFooter from "@/shared/components/TableFooter";
import DateFilter from "@/shared/components/DateFilter";
import Pagination from "@/shared/components/Pagination";
import { ExportExcellButton } from "@/shared/components/Tombol";
import { downloadCsv } from "@/shared/lib/csv";
import { useApiData } from "@/shared/lib/use-api-data";
import { Plus } from "lucide-react"
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import ListToolbar from '@/shared/components/ListToolbar';
import PageTitle from '@/shared/components/PageTitle';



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
    const activeFilters = countActiveFilters(filters);
    return (
        <div className="-m-4 md:-m-6 flex flex-col animate-in fade-in duration-500">
            <PageTitle title="Estimasi penawaran harga pembelian" />

            <div className="flex flex-col">
                <ListToolbar
                    searchValue={searchQuery}
                    onSearchChange={setSearchQuery}
                    searchLabel="Cari pembelian"
                    actions={<>
                        <ExportExcellButton iconOnly onClick={handleExportCSV} disabled={loading || filteredData.length === 0} />
                        <FilterToggle open={showFilter} count={activeFilters} onToggle={() => setShowFilter((v) => !v)} />
                        {canCreate && (
                            <Link
                                href="/dashboard/purchasing/transaksi/penawaran-harga/baru"
                                className={buttonVariants()}
                            >
                                <Plus className="w-4 h-4" />
                                Buat Penawaran Baru
                            </Link>
                        )}
                    </>}
                />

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

                {error && (
                    <div className="mx-6 mt-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg">{error}</div>
                )}

                <div className="overflow-x-auto">
                    <DataTable
                        className="min-w-160"
                        pinLeft={2}
                        pinRight={1}
                        rows={filteredData}
                        rowKey={(item) => item.id}
                        loading={loading}
                        empty="Belum ada data Penawaran."
                        columns={[
                            { key: 'no', label: 'No', width: '56px', className: 'text-gray-500', render: (item) => (page - 1) * 20 + filteredData.indexOf(item) + 1 },
                            { key: 'noOrder', label: 'No. Order', width: '180px', className: 'font-semibold text-gray-900', render: (item) => item.noOrder },
                            { key: 'namaClient', label: 'Nama Client', className: 'font-semibold text-gray-900', render: (item) => item.namaClient },
                            { key: 'status', label: 'Status', className: 'font-semibold text-gray-900', render: (item) => STATUS_UI[item.status] },
                            { key: 'aksi', label: 'Aksi', width: '96px', align: 'center', render: (item) => (
                                <Link href={estimasiPenawaranPath(item.id, base)} className={buttonVariants({ size: 'xs' })}>
                                    Detail
                                </Link>
                            ) },
                        ]}
                    />
                </div>
                <Pagination page={page} pageSize={20} total={total} onPageChange={setPage} />
                <TableFooter total={total} unit="penawaran" className="px-6 py-2" />
            </div>
        </div>
    )
}
