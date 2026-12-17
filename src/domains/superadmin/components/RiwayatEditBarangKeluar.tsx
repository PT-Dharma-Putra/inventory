"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { RotateCw } from "lucide-react";
import type { OutboundEditRequestRow as OutboundEditRow } from "@/domains/inventory/types";
import { listOutboundEditRequests } from "@/domains/inventory/api";
import DetailRiwayatEdit from "@/domains/inventory/components/RiwayatEditBarangKeluar";
import DataTable from "@/shared/components/DataTable";
import ScrollableTable from "@/shared/components/ScrollableTable";
import { Button } from "@/components/ui/button";
import Pagination from "@/shared/components/Pagination";
import { useApiData } from "@/shared/lib/use-api-data";
import { usePage } from "@/shared/lib/use-page";
import { formatDateTime } from "@/shared/lib/format-date";
import SelectField from '@/shared/components/SelectField';
import PageTitle from '@/shared/components/PageTitle';

const PAGE_SIZE_OPTIONS = [20, 50, 100];

export default function RiwayatEditBarangKeluar() {
  const [pageSize, setPageSize] = useState(20);
  const [page, setPage] = usePage(String(pageSize));
  const [historyId, setHistoryId] = useState<number | null>(null);
  const { data, loading, error, reload } = useApiData(
    () => listOutboundEditRequests({ page, pageSize, status: "USED" }),
    `outbound-edit-history|${page}|${pageSize}`,
    "Gagal memuat riwayat edit barang keluar.",
  );

  useEffect(() => {
    const timer = setInterval(reload, 15_000);
    window.addEventListener("focus", reload);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", reload);
    };
  }, [reload]);

  return (
    <div className="-m-4 md:-m-6 flex flex-col">
      <PageTitle
        title="Riwayat edit barang keluar"
        description="Daftar transaksi yang sudah diedit oleh gudang. Pilih Lihat Perubahan untuk melihat data yang diubah, nilai sebelum dan sesudah, pengedit, waktu edit, dan persetujuan superadmin."
      />
      <div className="flex flex-wrap items-center gap-3 border-b border-gray-100 px-6 py-3">
        <span className="text-sm text-gray-600">{data?.total ?? 0} transaksi sudah diedit</span>
        <div className="ml-auto flex items-center gap-3">
          <Link
            href="/dashboard/superadmin/transaksi/pengajuan-edit-barang-keluar"
            className="text-sm font-semibold text-primary"
          >
            Lihat Pengajuan Edit
          </Link>
          <span className="text-xs text-gray-500">Baris per halaman</span>
          <SelectField
            aria-label="Baris per halaman"
            className="w-20 h-9"
            value={String(pageSize)}
            onValueChange={(v) => setPageSize(Number(v))}
            options={PAGE_SIZE_OPTIONS.map((size) => ({ value: String(size), label: String(size) }))}
          />
          <Button type="button" variant="ghost" size="icon" onClick={reload} disabled={loading} aria-label="Muat ulang" title="Muat ulang" className="size-9">
            <RotateCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>
      <ScrollableTable ariaLabel="Tabel riwayat edit barang keluar" reserve={80}>
        <DataTable<OutboundEditRow>
          stickyHeader
          columns={[
            { key: "noTransaksi", label: "Transaksi", className: "font-semibold", render: ({ outbound }) => outbound.noTransaksi ?? outbound.id },
            {
              key: "client",
              label: "Client / SPK",
              render: ({ outbound }) => (
                <>
                  {outbound.clientName}
                  <br />
                  <span className="text-xs text-gray-500">{outbound.spk}</span>
                </>
              ),
            },
            { key: "itemName", label: "Produk/Proyek", render: ({ outbound }) => outbound.itemName },
            { key: "requestedByName", label: "Diedit oleh" },
            { key: "editedAt", label: "Waktu Edit", className: "whitespace-nowrap", render: ({ request }) => formatDateTime(request.editedAt) },
            {
              key: "action",
              label: "Aksi",
              render: ({ outbound }) => (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setHistoryId(outbound.id)}
                  aria-label={`Lihat perubahan barang keluar ${outbound.id}`}
                >
                  Lihat Perubahan
                </Button>
              ),
            },
          ]}
          rows={error ? [] : (data?.rows ?? [])}
          rowKey={({ request }) => request.id}
          onRowClick={({ outbound }) => setHistoryId(outbound.id)}
          loading={loading}
          empty={
            error ? (
              <>
                <p role="alert" className="text-red-600">{error}</p>
                <button type="button" onClick={reload} className="mt-2 underline">
                  Coba lagi
                </button>
              </>
            ) : (
              "Belum ada barang keluar yang diedit oleh gudang."
            )
          }
        />
      </ScrollableTable>
      <Pagination
        page={page}
        total={data?.total ?? 0}
        pageSize={pageSize}
        onPageChange={setPage}
      />
      {historyId !== null && (
        <DetailRiwayatEdit id={historyId} onClose={() => setHistoryId(null)} />
      )}
    </div>
  );
}
