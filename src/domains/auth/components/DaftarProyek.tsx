"use client";

import React, { useState } from "react";
import { Search } from "lucide-react";
import DataTable from "@/shared/components/DataTable";
import Pagination from "@/shared/components/Pagination";
import { listTrackingSpk } from "@/domains/ppic/api";
import { useApiData } from "@/shared/lib/use-api-data";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import { usePage } from "@/shared/lib/use-page";
import { formatDate } from "@/shared/lib/format-date";

type Proyek = {
  client: string;
  namaProyek: string;
  noSpk: string;
  spkMasuk: string;
};

const PAGE_SIZE_OPTIONS = [20, 50, 100];
const DEFAULT_PAGE_SIZE = 20;

export default function DaftarProyekPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebouncedValue(searchTerm);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  // Search or page size change resets to page 1.
  const [currentPage, setCurrentPage] = usePage(`${debouncedSearch}|${pageSize}`);

  // The whole list is fetched once and searched on the client, so every column counts.
  const { data: spkList, loading, error } = useApiData(
    () => listTrackingSpk(),
    'daftar-proyek',
  );

  const dataProyek: Proyek[] = (spkList ?? []).map((spk) => ({
    client: spk.client,
    namaProyek: spk.projectName ?? "-",
    noSpk: spk.noSpk,
    // shown as is from tracking, "-" when it has no date
    spkMasuk: formatDate(spk.tanggalMasuk),
  }));

  // Pencarian mencakup semua kolom yang tampil, termasuk SPK Masuk yang sudah diformat.
  const query = debouncedSearch.trim().toLowerCase();
  const filteredData = dataProyek.filter((item) =>
    Object.values(item).some((value) => value.toLowerCase().includes(query))
  );

  // Logika Pagination Data
  const startIndex = (currentPage - 1) * pageSize;
  const paginatedData = filteredData.slice(startIndex, startIndex + pageSize);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header Judul */}
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
        <div>
          <h1 className="text-xl font-bold text-gray-900 tracking-tight uppercase">DAFTAR PROYEK</h1>
          <p className="text-sm text-gray-500 mt-1">
            Daftar proyek yang tersedia.
          </p>
          <p role="status" className="mt-4 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-700">
            Setiap 30 menit sistem akan otomatis memuat ulang untuk mendapatkan proyek terbaru.
          </p>
        </div>
      </div>

      {/* Card Kontainer Utama */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
        {/* Baris Filter Header */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-6">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Cari di semua kolom..."
              aria-label="Cari di semua kolom Daftar Proyek"
              value={searchTerm}
              onChange={handleSearchChange}
              className="w-full pl-10 pr-4 py-2 bg-white border border-gray-200 rounded-xl text-xs text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
            />
          </div>
        </div>

        {/* Tabel Data */}
        <div className="overflow-x-auto border-t border-gray-100">
          <DataTable<Proyek>
            columns={[
              { key: "no", label: "No", width: "48px", align: "center", render: (item) => paginatedData.indexOf(item) + startIndex + 1 },
              { key: "client", label: "Client", className: "min-w-48 font-bold text-gray-900 uppercase" },
              { key: "namaProyek", label: "Nama Proyek", className: "min-w-56" },
              { key: "noSpk", label: "No. SPK", className: "min-w-44 font-semibold text-gray-900" },
              { key: "spkMasuk", label: "SPK Masuk", className: "min-w-32" },
            ]}
            rows={error ? [] : paginatedData}
            rowKey={(item) => item.noSpk}
            loading={loading}
            empty={error ? <span className="text-red-500">{error}</span> : "Data proyek tidak ditemukan."}
          />
        </div>

        {/* Komponen Pagination */}
        {filteredData.length > 0 && (
          <div className="mt-6 flex flex-col gap-3 border-t border-gray-100 pt-4">
            <label className="flex items-center justify-end gap-2 text-xs text-gray-500">
              Baris per halaman
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="px-2 py-1 bg-white border border-gray-200 rounded-md text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              >
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
            <Pagination
              page={currentPage}
              pageSize={pageSize}
              total={filteredData.length}
              onPageChange={setCurrentPage}
            />
          </div>
        )}
      </div>
    </div>
  );
}