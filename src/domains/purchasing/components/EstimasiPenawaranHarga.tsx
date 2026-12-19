"use client"

import { useCan } from "@/domains/auth/user-context";
import { usePageSize } from '@/shared/lib/use-page-size';
import { listPenawaran } from "@/domains/ppic/api";
import { estimasiPenawaranPath, penawaranBasePath, STATUS_UI } from "@/domains/ppic/data/penawaran-harga";
import DataTable from "@/shared/components/DataTable";
import { buttonVariants } from "@/components/ui/button";
import SelectField from "@/shared/components/SelectField";
import type { PenawaranApiStatus } from "@/domains/ppic/types";
import Pagination from "@/shared/components/Pagination";
import { ExportExcellButton } from "@/shared/components/Tombol";
import { downloadCsv } from "@/shared/lib/csv";
import { useApiData } from "@/shared/lib/use-api-data";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import ListToolbar from '@/shared/components/ListToolbar';
import { useSort } from '@/shared/components/SortableTh';
import { useDebouncedValue } from '@/shared/lib/use-debounced-value';
import PageTitle from '@/shared/components/PageTitle';



export default function EstimasiPenawaranHarga() {
  const pageSize = usePageSize();
    const [searchQuery, setSearchQuery] = useState('');
    const [status, setStatus] = useState<'' | PenawaranApiStatus>('');
    const router = useRouter();
    const query = useDebouncedValue(searchQuery.trim()) || undefined;
    const { sort, toggle, params: sortParams } = useSort();
    const filterKey = JSON.stringify([query, status, sortParams]);
    const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
    const page = pageState.key === filterKey ? pageState.page : 1;
    const base = penawaranBasePath(usePathname());
    const setPage = (next: number) => setPageState({ key: filterKey, page: next });

    const { data: result, loading, error } = useApiData(
        () => listPenawaran({ page, pageSize, ...sortParams, search: query, status: status || undefined }),
        `${filterKey}|${page}`,
        'Gagal memuat penawaran harga.',
    );
    const filteredData = result?.rows ?? [];
    const total = result?.total ?? 0;

    const handleExportCSV = () => {
        const rows: unknown[][] = [['No', 'No. Order', 'Nama Client', 'Status']];
        filteredData.forEach((item, index) => rows.push([(page - 1) * pageSize + index + 1, item.noOrder, item.namaClient, STATUS_UI[item.status]]));
        downloadCsv(`Penawaran_Harga_halaman-${page}.csv`, rows);
    };
    return (
        <div className="list-card">
            <PageTitle
                title="Penawaran harga / SPH"
                actions={<>
                    <ExportExcellButton iconOnly onClick={handleExportCSV} disabled={loading || filteredData.length === 0} />
                    {/* tersembunyi: tombol "Buat Penawaran Baru" ke /penawaran-harga/baru belum ada isinya (belum diimplementasikan) */}
                </>}
            />

            <div className="flex flex-col">
                <ListToolbar
                    searchValue={searchQuery}
                    onSearchChange={setSearchQuery}
                    searchLabel="Cari pembelian"
                >
                    <SelectField
                        aria-label="Status"
                        className="w-40 h-9"
                        value={status}
                        onValueChange={(v) => setStatus(v as '' | PenawaranApiStatus)}
                        options={[{ value: '', label: 'Semua status' }, ...(Object.keys(STATUS_UI) as PenawaranApiStatus[]).map((k) => ({ value: k, label: STATUS_UI[k] }))]}
                    />
                </ListToolbar>

                {error && (
                    <div className="mx-4 mt-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg">{error}</div>
                )}

                <div className="overflow-x-auto">
                    <DataTable
                        className="min-w-160"
                        sort={sort}
                        onSort={toggle}
                        pinLeft={1}
                        pinRight={1}
                        onRowClick={(item) => router.push(estimasiPenawaranPath(item.id, base))}
                        rows={filteredData}
                        rowKey={(item) => item.id}
                        loading={loading}
                        empty="Belum ada data Penawaran."
                        columns={[
                            { key: 'noOrder', label: 'No. Order', sortKey: 'noOrder', width: '180px', className: 'font-medium text-gray-800', render: (item) => item.noOrder },
                            { key: 'namaClient', label: 'Nama Client', sortKey: 'namaClient', className: 'font-medium text-gray-800', render: (item) => item.namaClient },
                            { key: 'status', label: 'Status', sortKey: 'status', className: 'font-medium text-gray-800', render: (item) => STATUS_UI[item.status] },
                            { key: 'aksi', label: 'Aksi', width: '96px', align: 'center', render: (item) => (
                                <Link href={estimasiPenawaranPath(item.id, base)} className={buttonVariants({ size: 'xs' })}>
                                    Detail
                                </Link>
                            ) },
                        ]}
                    />
                </div>
                <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />
            </div>
        </div>
    )
}
