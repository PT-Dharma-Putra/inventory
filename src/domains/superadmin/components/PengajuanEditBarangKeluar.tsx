"use client";

import Link from "next/link";
import { useUrlFilter } from '@/shared/hooks/useUrlFilter';
import { usePageSize } from '@/shared/lib/use-page-size';
import { Check, RotateCw, X } from "lucide-react";
import { toast } from "sonner";
import { useCan } from "@/domains/auth/user-context";
import { confirmAction } from "@/shared/components/ConfirmHost";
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
import Notice from "@/shared/components/Notice";
import { formatDateTime } from "@/shared/lib/format-date";
import SelectField from '@/shared/components/SelectField';
import ListToolbar from "@/shared/components/ListToolbar";
import { useSort } from "@/shared/components/SortableTh";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import { usePage } from "@/shared/lib/use-page";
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
  const canApprove = useCan("outbound.approve-edit");
  const [status, setStatus] = useUrlFilter<OutboundEditRequest["status"]>("status", Object.keys(statuses), "PENDING");
  const [searchQuery, setSearchQuery] = useState("");
  const query = useDebouncedValue(searchQuery.trim()) || undefined;
  const { sort, toggle, params: sortParams } = useSort();
  const key = JSON.stringify([status, query, sortParams]);
  const [page, setPage] = usePage(key);
  const [busy, setBusy] = useState<number | null>(null);
  const acting = useRef(false);
  const [actionError, setActionError] = useState("");
  const [historyId, setHistoryId] = useState<number | null>(null);
  // Pengajuan yang terbuka di panel kanan (diambil dari baris daftar, tanpa panggilan API baru).
  const { detailNo: detailId, show: setDetailId } = useDetailParam();
  const { data, loading, error, reload } = useApiData(
    () => listOutboundEditRequests({ page, pageSize, ...sortParams, search: query, status: status || undefined }),
    `${page}|${key}`,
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

  // fromSheet: setelah berhasil, pindah ke pengajuan menunggu berikutnya (atau tutup panel bila habis).
  const review = async (row: OutboundEditRow, approve: boolean, fromSheet = false) => {
    if (acting.current) return;
    acting.current = true;
    const id = row.outbound.id;
    setBusy(id);
    setActionError("");
    try {
      await (approve ? approveOutboundEdit(id) : rejectOutboundEdit(id));
      const no = row.outbound.noTransaksi ?? `#${id}`;
      toast.success(approve ? `${no} disetujui. Pengaju dapat mengedit satu kali.` : `${no} ditolak.`);
      if (fromSheet) {
        const pending = rows.filter((r) => r.request.status === "PENDING" && r.request.id !== row.request.id);
        const next = pending.find((r) => rows.indexOf(r) > detailIndex) ?? pending[0];
        setDetailId(next ? next.request.id : null);
        if (!next) toast("Semua pengajuan sudah diproses");
      }
      reload();
      // useNavBadges memuat ulang saat jendela difokus.
      window.dispatchEvent(new Event("focus"));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal meninjau pengajuan.";
      if (fromSheet) setActionError(msg);
      else toast.error(msg);
      reload();
    } finally {
      acting.current = false;
      setBusy(null);
    }
  };

  const rejectFromRow = async (row: OutboundEditRow) => {
    const no = row.outbound.noTransaksi ?? `#${row.outbound.id}`;
    if (!(await confirmAction({ title: `Tolak pengajuan ${no}?`, description: "Pengajuan yang ditolak tidak dapat diajukan ulang.", confirmLabel: "Tolak", destructive: true }))) return;
    void review(row, false);
  };

  const canReview = (row: OutboundEditRow) => canApprove && row.request.status === "PENDING";
  const primary = detail && canReview(detail) && busy === null ? () => void review(detail, true, true) : undefined;
  const hint = typeof navigator !== "undefined" && /Mac/i.test(navigator.platform) ? "Cmd+Enter" : "Ctrl+Enter";

  return (
    <div className="list-card">
      <PageTitle
        title="Pengajuan edit"
        notice={{ dismissKey: "pengajuan-edit-aturan", title: "Aturan pengajuan edit" }}
      />
      <Notice tone="info" title="Aturan pengajuan edit" dismissKey="pengajuan-edit-aturan" className="mx-4 mt-2 mb-3">
        Pengajuan dibuat maksimal 24 jam setelah transaksi dicatat. Persetujuan memberi admin pengaju izin untuk satu kali penyimpanan perubahan, dengan riwayat sebelum dan sesudah edit.
      </Notice>
      <ListToolbar searchValue={searchQuery} onSearchChange={setSearchQuery} placeholder="Cari transaksi, SPK, client, atau pengaju" searchLabel="Cari pengajuan edit" />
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
      <ScrollableTable ariaLabel="Tabel pengajuan edit barang keluar" reserve={80}>
        <DataTable<OutboundEditRow>
          cards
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
            { key: "requestedByName", label: "Pengaju", sortKey: "requestedByName" },
            { key: "reason", label: "Alasan", className: "max-w-48 truncate", render: ({ request }) => <span title={request.reason ?? undefined}>{request.reason || "—"}</span> },
            { key: "requestedAt", label: "Waktu Pengajuan", sortKey: "requestedAt", className: "whitespace-nowrap", render: ({ request }) => formatDateTime(request.requestedAt) },
            { key: "status", label: "Status", sortKey: "status", render: ({ request }) => <StatusBadge tone={STATUS_TONE[request.status]}>{statuses[request.status]}</StatusBadge> },
            {
              key: "aksi",
              label: <span className="sr-only">Aksi</span>,
              className: "w-px whitespace-nowrap",
              render: (row) =>
                canReview(row) ? (
                  <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                    <Button type="button" variant="ghost" size="icon-sm" disabled={busy !== null} title="Setujui" aria-label={`Setujui ${row.outbound.noTransaksi ?? row.outbound.id}`} onClick={(e) => { e.stopPropagation(); void review(row, true); }} className="border border-green-200 bg-white text-green-700 hover:border-green-600 hover:bg-green-600 hover:text-white">
                      <Check aria-hidden />
                    </Button>
                    <Button type="button" variant="ghost" size="icon-sm" disabled={busy !== null} title="Tolak" aria-label={`Tolak ${row.outbound.noTransaksi ?? row.outbound.id}`} onClick={(e) => { e.stopPropagation(); void rejectFromRow(row); }} className="border border-red-200 bg-white text-red-600 hover:border-red-600 hover:bg-red-600 hover:text-white">
                      <X aria-hidden />
                    </Button>
                  </div>
                ) : null,
            },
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
          size="sm"
          onPrimary={primary}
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
              {canReview(detail) && (
                <>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy !== null}
                    onClick={() => void review(detail, false, true)}
                    aria-label={`Tolak edit barang keluar ${detail.outbound.id}`}
                    className="border-red-200 font-semibold text-red-600 hover:bg-red-50 hover:text-red-700"
                  >
                    Tolak
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={busy !== null}
                    onClick={() => void review(detail, true, true)}
                    title={`Setujui (${hint})`}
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
              ["Alasan", detail.request.reason || "—"],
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
