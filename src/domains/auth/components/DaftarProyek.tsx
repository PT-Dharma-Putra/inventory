"use client";

import { useState } from "react";
import DataTable from "@/shared/components/DataTable";
import Pagination from "@/shared/components/Pagination";
import { getTrackingSpk, listTrackingSpk } from "@/domains/ppic/api";
import { useApiData } from "@/shared/lib/use-api-data";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import { usePage } from "@/shared/lib/use-page";
import { formatDate } from "@/shared/lib/format-date";
import Notice from "@/shared/components/Notice";
import SelectField from '@/shared/components/SelectField';
import PageTitle from '@/shared/components/PageTitle';
import ListToolbar from '@/shared/components/ListToolbar';
import DetailSheet from '@/shared/components/DetailSheet';
import { detailNav, useDetailParam } from '@/shared/hooks/useDetailParam';

type Proyek = {
  client: string;
  namaProyek: string;
  noSpk: string;
  spkMasuk: string;
};

// Isi panel detail: produk SPK dari tracking, dimuat saat panel dibuka.
function ProyekDetail({ noSpk }: { noSpk: string }) {
  const { data, loading, error } = useApiData(() => getTrackingSpk(noSpk), `proyek-${noSpk}`, "Gagal memuat detail proyek.");
  if (loading) return <p className="text-gray-500">Memuat...</p>;
  if (error || !data) return <p className="text-red-500">{error || "Detail proyek tidak ditemukan."}</p>;
  return (
    <section>
      <h3 className="mb-2 text-sm font-semibold text-gray-900">Produk</h3>
      {data.products.length === 0 ? <p className="text-gray-500">Belum ada produk.</p> : (
        <ul className="divide-y divide-gray-100">
          {data.products.map((p) => (
            <li key={p.id} className="py-2">
              <p className="font-medium text-gray-900">{p.name}</p>
              <p className="text-gray-500">{p.qty} {p.unit}{p.detail ? ` · ${p.detail}` : ""}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const PAGE_SIZE_OPTIONS = [20, 50, 100];
const DEFAULT_PAGE_SIZE = 20;

export default function DaftarProyekPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebouncedValue(searchTerm);
  const detail = useDetailParam();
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

  const { index, row: detailRow, prev, next } = detailNav(filteredData, (r) => r.noSpk, detail.detailId);

  return (
    <div className="-m-4 md:-m-6 flex flex-col animate-in fade-in duration-500">
      <PageTitle title="Daftar proyek" description="Daftar proyek yang tersedia." notice={{ dismissKey: "daftar-proyek-refresh", title: "Proyek dimuat ulang otomatis" }} />
      <Notice tone="info" title="Proyek dimuat ulang otomatis" dismissKey="daftar-proyek-refresh" className="mx-6 mb-4">
        Setiap 30 menit sistem akan otomatis memuat ulang untuk mendapatkan proyek terbaru.
      </Notice>

      <ListToolbar
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        placeholder="Cari di semua kolom..."
        searchLabel="Cari di semua kolom Daftar Proyek"
      />

      <div className="overflow-x-auto">
        <DataTable<Proyek>
          columns={[
            { key: "no", label: "No", width: "48px", align: "center", render: (item) => paginatedData.indexOf(item) + startIndex + 1 },
            { key: "client", label: "Client" },
            { key: "namaProyek", label: "Nama proyek", grow: true },
            { key: "noSpk", label: "No. SPK", className: "font-semibold text-gray-900" },
            { key: "spkMasuk", label: "SPK masuk" },
          ]}
          rows={error ? [] : paginatedData}
          rowKey={(item) => item.noSpk}
          onRowClick={(item) => detail.openDetail(item.noSpk)}
          rowClassName={(item) => (item.noSpk === detail.detailId ? "bg-primary-tint" : undefined)}
          loading={loading}
          empty={error ? <span className="text-red-500">{error}</span> : "Data proyek tidak ditemukan."}
        />
      </div>

      {filteredData.length > 0 && (
        <div className="flex flex-col gap-3 border-t border-gray-100 px-6 py-3">
          <div className="flex items-center justify-end gap-2 text-xs text-gray-500">
            Baris per halaman
            <SelectField
              aria-label="Baris per halaman"
              className="w-20 h-8"
              value={String(pageSize)}
              onValueChange={(v) => setPageSize(Number(v))}
              options={PAGE_SIZE_OPTIONS.map((size) => ({ value: String(size), label: String(size) }))}
            />
          </div>
          <Pagination
            page={currentPage}
            pageSize={pageSize}
            total={filteredData.length}
            onPageChange={setCurrentPage}
          />
        </div>
      )}

      {detailRow && (
        <DetailSheet
          open
          onOpenChange={(open) => { if (!open) detail.closeDetail(); }}
          title={detailRow.noSpk}
          subtitle={`${detailRow.client} · ${detailRow.namaProyek}`}
          position={{ index, total: filteredData.length }}
          onPrev={prev ? () => detail.setDetail(prev.noSpk) : undefined}
          onNext={next ? () => detail.setDetail(next.noSpk) : undefined}
        >
          <dl className="mb-6 grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2">
            {([["Client", detailRow.client], ["Nama proyek", detailRow.namaProyek], ["No. SPK", detailRow.noSpk], ["SPK masuk", detailRow.spkMasuk]] as const).map(([k, v]) => (
              <div key={k} className="flex flex-col">
                <dt className="text-gray-500">{k}</dt>
                <dd className="font-semibold text-gray-900 break-words">{v}</dd>
              </div>
            ))}
          </dl>
          <ProyekDetail noSpk={detailRow.noSpk} />
        </DetailSheet>
      )}
    </div>
  );
}
