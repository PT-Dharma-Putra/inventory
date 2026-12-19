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
import { usePageSize } from '@/shared/lib/use-page-size';
import Pagination from "@/shared/components/Pagination";
import { useApiData } from "@/shared/lib/use-api-data";
import { usePage } from "@/shared/lib/use-page";
import { formatDateTime } from "@/shared/lib/format-date";
import ListToolbar from "@/shared/components/ListToolbar";
import { useSort } from "@/shared/components/SortableTh";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import PageTitle from '@/shared/components/PageTitle';


export default function RiwayatEditBarangKeluar() {
  const pageSize = usePageSize();
  const [searchQuery, setSearchQuery] = useState("");
  const query = useDebouncedValue(searchQuery.trim()) || undefined;
  const { sort, toggle, params: sortParams } = useSort();
  const key = JSON.stringify([pageSize, query, sortParams]);
  const [page, setPage] = usePage(key);
  const [historyId, setHistoryId] = useState<number | null>(null);
  const { data, loading, error, reload } = useApiData(
    () => listOutboundEditRequests({ page, pageSize, ...sortParams, search: query, status: "USED" }),
    `outbound-edit-history|${page}|${key}`,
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
    <div className="list-card">
      <PageTitle
        title="Riwayat edit"
      />
      <ListToolbar searchValue={searchQuery} onSearchChange={setSearchQuery} placeholder="Cari transaksi, SPK, client, atau pengaju" searchLabel="Cari pengajuan edit" />
      <div className="flex flex-wrap items-center gap-3 border-b border-gray-100 px-4 py-3">
        <div className="ml-auto flex items-center gap-3">
          <Link
            href="/dashboard/superadmin/transaksi/pengajuan-edit-barang-keluar"
            className="text-sm font-semibold text-primary"
          >
            Lihat Pengajuan Edit
          </Link>
          <Button type="button" variant="ghost" size="icon" onClick={reload} disabled={loading} aria-label="Muat ulang" title="Muat ulang" className="size-9">
            <RotateCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>
      <ScrollableTable ariaLabel="Tabel riwayat edit barang keluar" reserve={80}>
        <DataTable<OutboundEditRow>
          stickyHeader
          sort={sort}
          onSort={toggle}
          columns={[
            { key: "noTransaksi", label: "Transaksi", sortKey: "noTransaksi", className: "font-semibold", render: ({ outbound }) => outbound.noTransaksi ?? outbound.id },
            {
              key: "client",
              label: "Client / SPK",
              sortKey: "clientName",
              render: ({ outbound }) => (
                <>
                  {outbound.clientName}
                  <br />
                  <span className="text-xs text-gray-500">{outbound.spk}</span>
                </>
              ),
            },
            { key: "itemName", label: "Produk/Proyek", grow: true, render: ({ outbound }) => outbound.itemName },
            { key: "requestedByName", label: "Diedit oleh", sortKey: "requestedByName" },
            { key: "editedAt", label: "Waktu Edit", sortKey: "editedAt", className: "whitespace-nowrap", render: ({ request }) => formatDateTime(request.editedAt) },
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
