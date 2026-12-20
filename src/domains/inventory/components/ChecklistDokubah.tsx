"use client";

import { useState } from "react";
import { usePageSize } from '@/shared/lib/use-page-size';
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useSort } from "@/shared/components/SortableTh";
import ScrollableTable from "@/shared/components/ScrollableTable";
import DataBarangToolbar from "./data-barang/DataBarangToolbar";
import Pagination from "@/shared/components/Pagination";
import { listChecklistDokubah } from "@/domains/inventory/api";
import { useApiData } from "@/shared/lib/use-api-data";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import DataTable from '@/shared/components/DataTable';
import PageTitle from '@/shared/components/PageTitle';


export default function CeklistDokubahPage() {
  const pageSize = usePageSize();
  const pathname = usePathname();
  const router = useRouter();
  const { sort, toggle, params: sortParams } = useSort();
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query.trim());
  const [page, setPage] = useState(1);

  const { data: loaded } = useApiData(
    () => listChecklistDokubah({ page, pageSize: pageSize, search: debouncedQuery || undefined, ...sortParams }),
    `${debouncedQuery}|${JSON.stringify(sortParams)}|${page}`,
    "Gagal memuat data checklist Dokubah.",
  );
  const pageRows = loaded?.rows ?? [];
  const total = loaded?.total ?? 0;

  return (
    <main className="flex flex-col">
      <PageTitle title="Checklist dokubah" />

      <div className="list-card">
        <DataBarangToolbar
          searchValue={query}
          onSearchChange={(value) => { setQuery(value); setPage(1); }}
          placeholder="Cari checklist"
        />

        {/* Tabel */}
        <ScrollableTable ariaLabel="Tabel checklist dokubah" reserve={96}>
          <DataTable
            stickyHeader
            pinLeft={1}
            pinRight={1}
            sort={sort}
            onSort={(key) => { toggle(key); setPage(1); }}
            onRowClick={(row) => router.push(`${pathname}/${row.dokubahId}`)}
            rows={pageRows}
            rowKey={(row) => row.dokubahId}
            empty="Data checklist Dokubah tidak ditemukan."
            columns={[
              { key: 'kodeDokubah', label: 'Kode Dokubah', sortKey: 'noSpk', width: '180px', render: (row) => <Link href={`${pathname}/${row.dokubahId}`} className="font-medium text-primary hover:underline" onClick={(e) => e.stopPropagation()}>{row.kodeDokubah}</Link> },
              { key: 'namaClient', label: 'Klien', sortKey: 'client', render: (row) => <span className="text-gray-900">{row.namaClient}</span> },
              { key: 'namaItem', label: 'Proyek', render: (row) => row.namaItem },
            ]}
          />
        </ScrollableTable>

        <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />
      </div>
    </main>
  );
}