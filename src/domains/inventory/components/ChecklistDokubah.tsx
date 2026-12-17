"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import ScrollableTable from "@/shared/components/ScrollableTable";
import DataBarangToolbar from "./data-barang/DataBarangToolbar";
import Pagination from "@/shared/components/Pagination";
import { listChecklistDokubah } from "@/domains/inventory/api";
import { useApiData } from "@/shared/lib/use-api-data";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import DataTable from '@/shared/components/DataTable';
import PageTitle from '@/shared/components/PageTitle';

const PAGE_SIZE = 20;

export default function CeklistDokubahPage() {
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query.trim());
  const [page, setPage] = useState(1);

  const { data: loaded } = useApiData(
    () => listChecklistDokubah({ page, pageSize: PAGE_SIZE, search: debouncedQuery || undefined }),
    `${debouncedQuery}|${page}`,
    "Gagal memuat data checklist Dokubah.",
  );
  const pageRows = loaded?.rows ?? [];
  const total = loaded?.total ?? 0;

  return (
    <main className="-m-4 md:-m-6 flex flex-col animate-in fade-in duration-500">
      <PageTitle title="Daftar checklist dokubah" />

      <div className="flex flex-col">
        <DataBarangToolbar
          searchValue={query}
          onSearchChange={(value) => { setQuery(value); setPage(1); }}
          placeholder="Silahkan cari data"
        />

        {/* Tabel */}
        <ScrollableTable ariaLabel="Tabel checklist dokubah" reserve={96}>
          <DataTable
            stickyHeader
            pinLeft={2}
            pinRight={1}
            rows={pageRows}
            rowKey={(row) => row.dokubahId}
            empty="Data checklist Dokubah tidak ditemukan."
            columns={[
              { key: 'no', label: 'No.', width: '56px', render: (row) => `${(page - 1) * PAGE_SIZE + pageRows.indexOf(row) + 1}.` },
              { key: 'kodeDokubah', label: 'Kode Dokubah', width: '180px', render: (row) => <span className="font-semibold text-gray-900">{row.kodeDokubah}</span> },
              { key: 'namaClient', label: 'Nama Client', render: (row) => <span className="text-gray-900">{row.namaClient}</span> },
              { key: 'namaItem', label: 'Nama Item/Proyek', render: (row) => row.namaItem },
              { key: 'action', label: 'Aksi', align: 'center', width: '96px', render: (row) => (
                // Membuka halaman Checklist Dokubah: [alamat halaman ini]/[id]
                <Link href={`${pathname}/${row.dokubahId}`} className="inline-block px-4 py-1.5 bg-primary text-white text-xs font-semibold rounded-lg hover:bg-primary/90 transition-colors">Detail</Link>
              ) },
            ]}
          />
        </ScrollableTable>

        <Pagination page={page} pageSize={PAGE_SIZE} total={total} onPageChange={setPage} />
      </div>
    </main>
  );
}