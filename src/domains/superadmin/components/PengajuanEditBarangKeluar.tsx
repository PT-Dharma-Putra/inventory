"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  approveOutboundEdit,
  listOutboundEditRequests,
  rejectOutboundEdit,
} from "@/domains/inventory/api";
import type { OutboundEditRequest, OutboundEditRequestRow as OutboundEditRow } from "@/domains/inventory/types";
import RiwayatEditBarangKeluar from "@/domains/inventory/components/RiwayatEditBarangKeluar";
import DataTable from "@/shared/components/DataTable";
import { Button } from "@/components/ui/button";
import { useApiData } from "@/shared/lib/use-api-data";
import Pagination from "@/shared/components/Pagination";
import { formatDateTime } from "@/shared/lib/format-date";

const statuses = {
  PENDING: "Menunggu persetujuan",
  APPROVED: "Disetujui",
  REJECTED: "Ditolak",
  USED: "Sudah diedit",
};

export default function PengajuanEditBarangKeluar() {
  return <DaftarPengajuanEdit riwayatHref="/dashboard/superadmin/laporan/riwayat-edit-barang-keluar" />;
}

// Dipakai juga oleh PPIC, yang tidak punya halaman riwayat.
export function DaftarPengajuanEdit({ riwayatHref }: { riwayatHref?: string }) {
  const [status, setStatus] = useState<OutboundEditRequest["status"] | "">("PENDING");
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState<number | null>(null);
  const acting = useRef(false);
  const [actionError, setActionError] = useState("");
  const [message, setMessage] = useState("");
  const [historyId, setHistoryId] = useState<number | null>(null);
  const { data, loading, error, reload } = useApiData(
    () => listOutboundEditRequests({ page, pageSize: 20, status: status || undefined }),
    `${page}|${status}`,
    "Gagal memuat pengajuan edit barang keluar.",
  );
  useEffect(() => {
    const timer = setInterval(reload, 15_000);
    window.addEventListener("focus", reload);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", reload);
    };
  }, [reload]);

  const review = async (id: number, approve: boolean) => {
    if (acting.current) return;
    acting.current = true;
    setBusy(id);
    setActionError("");
    setMessage("");
    try {
      await (approve ? approveOutboundEdit(id) : rejectOutboundEdit(id));
      setMessage(
        approve
          ? "Pengajuan disetujui. Admin pengaju dapat mengedit transaksi satu kali."
          : "Pengajuan edit ditolak.",
      );
      reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Gagal meninjau pengajuan.");
      reload();
    } finally {
      acting.current = false;
      setBusy(null);
    }
  };

  return (
    <div className="pb-10">
      <h1 className="mb-3 text-xl font-extrabold uppercase">PENGAJUAN EDIT BARANG KELUAR</h1>
      {riwayatHref && (
        <Link href={riwayatHref} className="mb-4 inline-flex text-sm font-semibold text-indigo-600">
          Lihat Riwayat Edit Gudang
        </Link>
      )}
      <p className="mb-5 text-sm text-gray-600">
        Pengajuan dibuat maksimal 24 jam setelah transaksi dicatat. Persetujuan memberi admin
        pengaju izin untuk satu kali penyimpanan perubahan, dengan riwayat sebelum dan sesudah edit.
      </p>
      {actionError && (
        <p role="alert" className="mb-4 text-sm text-red-600">
          {actionError}
        </p>
      )}
      {message && (
        <p role="status" className="mb-4 text-sm text-green-700">
          {message}
        </p>
      )}
      <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
        <div className="flex flex-wrap items-center gap-3 border-b border-gray-100 p-5">
          <label htmlFor="pengajuan-edit-status" className="text-sm font-semibold">
            Status
          </label>
          <select
            id="pengajuan-edit-status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as typeof status);
              setPage(1);
            }}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
          >
            <option value="">Semua</option>
            {Object.entries(statuses).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <Button type="button" variant="link" onClick={reload} disabled={loading} className="ml-auto font-semibold">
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
              { key: "requestedByName", label: "Pengaju" },
              { key: "requestedAt", label: "Waktu Pengajuan", className: "whitespace-nowrap", render: ({ request }) => formatDateTime(request.requestedAt) },
              { key: "status", label: "Status", render: ({ request }) => statuses[request.status] },
              {
                key: "action",
                label: "Action",
                render: ({ request, outbound }) => (
                  <div className="flex flex-wrap items-center gap-2">
                    {request.status === "PENDING" && (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          disabled={busy !== null}
                          onClick={() => void review(outbound.id, true)}
                          aria-label={`Setujui edit barang keluar ${outbound.id}`}
                          className="font-semibold"
                        >
                          {busy === outbound.id ? "Memproses..." : "Setujui"}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          disabled={busy !== null}
                          onClick={() => void review(outbound.id, false)}
                          aria-label={`Tolak edit barang keluar ${outbound.id}`}
                          className="font-semibold"
                        >
                          Tolak
                        </Button>
                      </>
                    )}
                    <Button
                      type="button"
                      variant="link"
                      size="xs"
                      onClick={() => setHistoryId(outbound.id)}
                      aria-label={`Riwayat edit barang keluar ${outbound.id}`}
                      className="text-blue-600"
                    >
                      Riwayat Edit
                    </Button>
                  </div>
                ),
              },
            ]}
            rows={error ? [] : (data?.rows ?? [])}
            rowKey={({ request }) => request.id}
            loading={loading}
            empty={error ? <span role="alert" className="text-red-600">{error}</span> : "Tidak ada pengajuan edit."}
          />
        </div>
        <Pagination page={page} total={data?.total ?? 0} pageSize={20} onPageChange={setPage} />
      </div>
      {historyId !== null && (
        <RiwayatEditBarangKeluar id={historyId} onClose={() => setHistoryId(null)} />
      )}
    </div>
  );
}
