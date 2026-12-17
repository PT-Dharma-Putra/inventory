"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search } from "lucide-react";
import Pagination from "@/shared/components/Pagination";
import { listChecklistDokubah } from "@/domains/inventory/api";
import { useApiData } from "@/shared/lib/use-api-data";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import DataTable from '@/shared/components/DataTable';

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
    <main className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
      <h1 className="text-xl font-extrabold text-black tracking-wide uppercase mb-4">
        DAFTAR CHECKLIST DOKUBAH
      </h1>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col">
        {/* Toolbar */}
        <div className="p-5 border-b border-gray-100 bg-gray-50/50">
          <div className="relative w-full max-w-xs">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-4 w-4 text-gray-400" />
            </div>
            <input
              type="text"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              placeholder="Silahkan cari data"
              aria-label="Cari checklist Dokubah"
              className="block w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-xl leading-5 bg-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary sm:text-sm transition-all shadow-sm"
            />
          </div>
        </div>

        {/* Tabel */}
        <div className="overflow-x-auto">
          <DataTable
            rows={pageRows}
            rowKey={(row) => row.dokubahId}
            empty="Data checklist Dokubah tidak ditemukan."
            columns={[
              { key: 'no', label: 'No.', width: '5rem', render: (row) => `${(page - 1) * PAGE_SIZE + pageRows.indexOf(row) + 1}.` },
              { key: 'kodeDokubah', label: 'Kode Dokubah', render: (row) => <span className="font-semibold text-gray-900">{row.kodeDokubah}</span> },
              { key: 'namaClient', label: 'Nama Client', render: (row) => <span className="text-gray-900">{row.namaClient}</span> },
              { key: 'namaItem', label: 'Nama Item/Proyek', render: (row) => row.namaItem },
              { key: 'action', label: 'Action', align: 'center', render: (row) => (
                // Membuka halaman Checklist Dokubah: [alamat halaman ini]/[id]
                <Link href={`${pathname}/${row.dokubahId}`} className="inline-block px-4 py-1.5 bg-primary text-white text-xs font-semibold rounded-lg hover:bg-primary/90 transition-colors">Detail</Link>
              ) },
            ]}
          />
        </div>

        <Pagination page={page} pageSize={PAGE_SIZE} total={total} onPageChange={setPage} />
      </div>
    </main>
  );
}