"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { OutboundEditRequestRow as OutboundEditRow } from "@/domains/inventory/types";
import { listOutboundEditRequests } from "@/domains/inventory/api";
import DetailRiwayatEdit from "@/domains/inventory/components/RiwayatEditBarangKeluar";
import DataTable from "@/shared/components/DataTable";
import { Button } from "@/components/ui/button";
import Pagination from "@/shared/components/Pagination";
import { useApiData } from "@/shared/lib/use-api-data";
import { usePage } from "@/shared/lib/use-page";
import { formatDateTime } from "@/shared/lib/format-date";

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
    <div className="pb-10">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold uppercase">RIWAYAT EDIT BARANG KELUAR</h1>
        <Link
          href="/dashboard/superadmin/transaksi/pengajuan-edit-barang-keluar"
          className="text-sm font-semibold text-indigo-600"
        >
          Lihat Pengajuan Edit
        </Link>
      </div>
      <p className="mb-5 text-sm text-gray-600">
        Daftar transaksi yang sudah diedit oleh gudang. Pilih Lihat Perubahan untuk melihat data
        yang diubah, nilai sebelum dan sesudah, pengedit, waktu edit, dan persetujuan superadmin.
      </p>
      <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
        <div className="flex items-center justify-between gap-3 border-b border-gray-100 p-5">
          <span className="text-sm text-gray-600">{data?.total ?? 0} transaksi sudah diedit</span>
          <Button type="button" variant="link" onClick={reload} disabled={loading} className="font-semibold">
            Muat ulang
          </Button>
        </div>
        <div className="overflow-x-auto">
          <DataTable<OutboundEditRow>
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
                label: "Action",
                render: ({ outbound }) => (
                  <button
                    type="button"
                    onClick={() => setHistoryId(outbound.id)}
                    aria-label={`Lihat perubahan barang keluar ${outbound.id}`}
                    className="rounded-lg border border-primary/30 px-3 py-2 text-xs font-semibold text-primary hover:bg-primary-tint"
                  >
                    Lihat Perubahan
                  </button>
                ),
              },
            ]}
            rows={error ? [] : (data?.rows ?? [])}
            rowKey={({ request }) => request.id}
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
        </div>
        <div className="flex flex-col gap-3 border-t border-gray-100 pt-4">
          <label className="flex items-center justify-end gap-2 px-4 text-xs text-gray-500">
            Baris per halaman
            <select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="rounded-md border border-gray-200 bg-white px-2 py-1 text-xs text-gray-800 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              {PAGE_SIZE_OPTIONS.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
          <Pagination
            page={page}
            total={data?.total ?? 0}
            pageSize={pageSize}
            onPageChange={setPage}
          />
        </div>
      </div>
      {historyId !== null && (
        <DetailRiwayatEdit id={historyId} onClose={() => setHistoryId(null)} />
      )}
    </div>
  );
}
