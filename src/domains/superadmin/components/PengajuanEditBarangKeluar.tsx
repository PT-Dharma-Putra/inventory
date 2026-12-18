"use client";

import Link from "next/link";
import { useUrlFilter } from '@/shared/hooks/useUrlFilter';
import { usePageSize } from '@/shared/lib/use-page-size';
import { RotateCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  approveOutboundEdit,
  listOutboundEditRequests,
  rejectOutboundEdit,
} from "@/domains/inventory/api";
import type { OutboundEditRequest, OutboundEditRequestRow as OutboundEditRow } from "@/domains/inventory/types";
import RiwayatEditBarangKeluar from "@/domains/inventory/components/RiwayatEditBarangKeluar";
import DataTable from "@/shared/components/DataTable";
import ScrollableTable from "@/shared/components/ScrollableTable";
import DetailSheet from "@/shared/components/DetailSheet";
import { useDetailParam } from "@/shared/hooks/useDetailParam";
import StatusBadge, { type BadgeTone } from "@/shared/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { useApiData } from "@/shared/lib/use-api-data";
import Pagination from "@/shared/components/Pagination";
import { formatDateTime } from "@/shared/lib/format-date";
import SelectField from '@/shared/components/SelectField';
import PageTitle from '@/shared/components/PageTitle';

const statuses = {
  PENDING: "Menunggu persetujuan",
  APPROVED: "Disetujui",
  REJECTED: "Ditolak",
  USED: "Sudah diedit",
};

const STATUS_TONE: Record<OutboundEditRequest["status"], BadgeTone> = { PENDING: "amber", APPROVED: "blue", REJECTED: "red", USED: "green" };

export default function PengajuanEditBarangKeluar() {
  return <DaftarPengajuanEdit riwayatHref="/dashboard/superadmin/laporan/riwayat-edit-barang-keluar" />;
}

// Dipakai juga oleh PPIC, yang tidak punya halaman riwayat.
export function DaftarPengajuanEdit({ riwayatHref }: { riwayatHref?: string }) {
  const pageSize = usePageSize();
  const [status, setStatus] = useUrlFilter<OutboundEditRequest["status"]>("status", Object.keys(statuses), "PENDING");
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState<number | null>(null);
  const acting = useRef(false);
  const [actionError, setActionError] = useState("");
  const [message, setMessage] = useState("");
  const [historyId, setHistoryId] = useState<number | null>(null);
  // Pengajuan yang terbuka di panel kanan (diambil dari baris daftar, tanpa panggilan API baru).
  const { detailNo: detailId, show: setDetailId } = useDetailParam();
  const { data, loading, error, reload } = useApiData(
    () => listOutboundEditRequests({ page, pageSize, status: status || undefined }),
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

  const rows = error ? [] : (data?.rows ?? []);
  const detailIndex = detailId === null ? -1 : rows.findIndex((r) => r.request.id === detailId);
  const detail = detailIndex >= 0 ? rows[detailIndex] : null;

  const review = async (row: OutboundEditRow, approve: boolean) => {
    if (acting.current) return;
    acting.current = true;
    const id = row.outbound.id;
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
      // Pindah ke pengajuan menunggu berikutnya di daftar ini; tutup bila tidak ada.
      const pending = rows.filter((r) => r.request.status === "PENDING" && r.request.id !== row.request.id);
      const next = pending.find((r) => rows.indexOf(r) > detailIndex) ?? pending[0];
      setDetailId(next ? next.request.id : null);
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
    <div className="list-card">
      <PageTitle
        title="Pengajuan edit barang keluar"
        description="Pengajuan dibuat maksimal 24 jam setelah transaksi dicatat. Persetujuan memberi admin pengaju izin untuk satu kali penyimpanan perubahan, dengan riwayat sebelum dan sesudah edit."
      />
      <div className="flex flex-wrap items-center gap-3 border-b border-gray-100 px-4 py-3">
        <label htmlFor="pengajuan-edit-status" className="text-sm text-gray-800">
          Status
        </label>
        <SelectField
          aria-label="Status"
          className="h-9 w-48"
          value={status}
          onValueChange={(v) => {
            setStatus(v as typeof status);
            setPage(1);
            setDetailId(null);
          }}
          options={[{ value: '', label: 'Semua' }, ...Object.entries(statuses).map(([value, label]) => ({ value, label }))]}
        />
        <div className="ml-auto flex items-center gap-3">
          {riwayatHref && (
            <Link href={riwayatHref} className="text-sm font-semibold text-primary">
              Lihat Riwayat Edit Gudang
            </Link>
          )}
          <Button type="button" variant="ghost" size="icon" onClick={reload} disabled={loading} aria-label="Muat ulang" title="Muat ulang" className="size-9">
            <RotateCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>
      {actionError && !detail && (
        <p role="alert" className="mx-4 mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-600">
          {actionError}
        </p>
      )}
      {message && (
        <p role="status" className="mx-4 mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-700">
          {message}
        </p>
      )}
      <ScrollableTable ariaLabel="Tabel pengajuan edit barang keluar" reserve={80}>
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
            { key: "requestedByName", label: "Pengaju" },
            { key: "requestedAt", label: "Waktu Pengajuan", className: "whitespace-nowrap", render: ({ request }) => formatDateTime(request.requestedAt) },
            { key: "status", label: "Status", render: ({ request }) => <StatusBadge tone={STATUS_TONE[request.status]}>{statuses[request.status]}</StatusBadge> },
          ]}
          rows={rows}
          rowKey={({ request }) => request.id}
          onRowClick={(row) => setDetailId(row.request.id)}
          rowClassName={({ request }) => (request.id === detailId ? "bg-primary-tint [--pin-bg:var(--primary-tint)] shadow-[inset_3px_0_0_var(--primary)]" : undefined)}
          loading={loading}
          empty={error ? <span role="alert" className="text-red-600">{error}</span> : "Tidak ada pengajuan edit."}
        />
      </ScrollableTable>
      <Pagination page={page} total={data?.total ?? 0} pageSize={pageSize} onPageChange={setPage} />

      {detail && (
        <DetailSheet
          open
          onOpenChange={(open) => { if (!open) setDetailId(null); }}
          title={detail.outbound.noTransaksi ?? `#${detail.outbound.id}`}
          subtitle={`${detail.requestedByName} · ${formatDateTime(detail.request.requestedAt)}`}
          position={{ index: detailIndex, total: rows.length }}
          onPrev={detailIndex > 0 ? () => setDetailId(rows[detailIndex - 1].request.id) : undefined}
          onNext={detailIndex < rows.length - 1 ? () => setDetailId(rows[detailIndex + 1].request.id) : undefined}
          footer={
            <>
            {actionError && <p role="alert" className="mb-3 text-sm text-red-600">{actionError}</p>}
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => { setDetailId(null); setHistoryId(detail.outbound.id); }}
                aria-label={`Riwayat edit barang keluar ${detail.outbound.id}`}
                className="mr-auto"
              >
                Riwayat Edit
              </Button>
              {detail.request.status === "PENDING" && (
                <>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy !== null}
                    onClick={() => void review(detail, false)}
                    aria-label={`Tolak edit barang keluar ${detail.outbound.id}`}
                    className="border-red-200 font-semibold text-red-600 hover:bg-red-50 hover:text-red-700"
                  >
                    Tolak
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={busy !== null}
                    onClick={() => void review(detail, true)}
                    aria-label={`Setujui edit barang keluar ${detail.outbound.id}`}
                    className="font-semibold"
                  >
                    {busy === detail.outbound.id ? "Memproses..." : "Setujui"}
                  </Button>
                </>
              )}
            </div>
            </>
          }
        >
          <dl className="grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2">
            {([
              ["Transaksi", detail.outbound.noTransaksi ?? detail.outbound.id],
              ["Status", statuses[detail.request.status]],
              ["Client", detail.outbound.clientName],
              ["SPK", detail.outbound.spk],
              ["Produk/Proyek", detail.outbound.itemName],
              ["Pengaju", detail.requestedByName],
              ["Waktu pengajuan", formatDateTime(detail.request.requestedAt)],
            ] as const).map(([k, v]) => (
              <div key={k} className="flex flex-col">
                <dt className="text-gray-500">{k}</dt>
                <dd className="break-words font-semibold text-gray-900">{v ?? "-"}</dd>
              </div>
            ))}
          </dl>
        </DetailSheet>
      )}
      {historyId !== null && (
        <RiwayatEditBarangKeluar id={historyId} onClose={() => setHistoryId(null)} />
      )}
    </div>
  );
}
