"use client";

import React from "react";
import { useRouter } from "next/navigation";
import DataTable from "@/shared/components/DataTable";
import PageTitle from "@/shared/components/PageTitle";
import QueueCard from "@/shared/components/QueueCard";
import StatCard from "@/shared/components/StatCard";
import StatusBadge from "@/shared/components/StatusBadge";
import { useApiData } from "@/shared/lib/use-api-data";
import { formatDateTime } from "@/shared/lib/format-date";
import { listOutboundEditRequests } from "@/domains/inventory/api";
import { listApprovals } from "@/domains/ppic/api";
import { listAuditLogs, listBugReports, listUsers } from "../api";
import type { AuditAction } from "../types";

const EDIT_PATH = "/dashboard/superadmin/transaksi/pengajuan-edit-barang-keluar";
const LOG_PATH = "/dashboard/superadmin/log-aktivitas";
const ACTIONS: Record<AuditAction, { label: string; tone: "green" | "blue" | "red" | "amber" }> = {
  CREATE: { label: "Tambah", tone: "green" },
  UPDATE: { label: "Ubah", tone: "blue" },
  DELETE: { label: "Hapus", tone: "red" },
  CANCEL: { label: "Batal", tone: "amber" },
};

function Count({ label, fetcher, href }: { label: string; fetcher: () => Promise<{ total: number }>; href: string }) {
  const { data, error } = useApiData(fetcher, `mgmt-${label}`);
  return <StatCard label={label} value={data?.total} error={error} href={href} />;
}

function PengajuanEdit() {
  const router = useRouter();
  const { data, loading, error } = useApiData(() => listOutboundEditRequests({ status: "PENDING", pageSize: 5 }), "mgmt-edit-queue");
  const rows = data?.rows ?? [];
  return (
    <QueueCard title="Pengajuan edit menunggu" href={EDIT_PATH} loading={loading} error={error} hasRows={rows.length > 0} empty="Tidak ada pengajuan yang menunggu.">
      <DataTable
        rows={rows}
        rowKey={(r) => r.request.id}
        onRowClick={(r) => router.push(`${EDIT_PATH}?detail=${r.request.id}`)}
        columns={[
          { key: "trx", label: "Transaksi", className: "font-semibold", render: ({ outbound }) => outbound.noTransaksi ?? outbound.id },
          { key: "item", label: "Produk/Proyek", render: ({ outbound }) => outbound.itemName },
          { key: "by", label: "Pengaju", render: (r) => r.requestedByName },
          { key: "at", label: "Diajukan", className: "whitespace-nowrap", render: ({ request }) => formatDateTime(request.requestedAt) },
        ]}
      />
    </QueueCard>
  );
}

function LogTerbaru() {
  const router = useRouter();
  const { data, loading, error } = useApiData(() => listAuditLogs({ pageSize: 10 }), "mgmt-logs");
  const rows = data?.rows ?? [];
  return (
    <QueueCard title="Aktivitas terbaru" href={LOG_PATH} loading={loading} error={error} hasRows={rows.length > 0} empty="Belum ada aktivitas.">
      <DataTable
        rows={rows}
        rowKey={(r) => r.id}
        onRowClick={(r) => router.push(`${LOG_PATH}?detail=${r.id}`)}
        columns={[
          { key: "at", label: "Waktu", className: "whitespace-nowrap", render: (r) => formatDateTime(r.createdAt) },
          { key: "user", label: "Pengguna", render: (r) => r.username ?? "Pengguna terhapus" },
          { key: "action", label: "Aksi", render: (r) => { const a = ACTIONS[r.action]; return a ? <StatusBadge tone={a.tone}>{a.label}</StatusBadge> : r.action; } },
          { key: "table", label: "Data", render: (r) => <>{r.tableName} <span className="text-gray-400">#{r.recordId}</span></> },
        ]}
      />
    </QueueCard>
  );
}

// Superadmin landing: what needs attention across divisions.
export default function ManajemenDashboard() {
  return (
    <div className="animate-in fade-in duration-500">
      <PageTitle title="Dashboard manajemen" description="Hal yang perlu ditindaklanjuti lintas divisi." />
      <div className="mb-(--section-gap) grid grid-cols-1 gap-(--section-gap) sm:grid-cols-2 lg:grid-cols-4">
        <Count label="Pengajuan edit menunggu" href={EDIT_PATH} fetcher={() => listOutboundEditRequests({ status: "PENDING", pageSize: 1 })} />
        <Count label="Permintaan pembelian menunggu" href="/dashboard/ppic/transaksi/permintaan-pembelian" fetcher={() => listApprovals({ type: "purchase-request", status: "pending", pageSize: 1 })} />
        <Count label="Laporan masalah terbuka" href="/dashboard/superadmin/laporan-masalah" fetcher={() => listBugReports({ status: "OPEN", pageSize: 1 })} />
        <Count label="Pengguna" href="/dashboard/superadmin/users" fetcher={() => listUsers({ pageSize: 1 })} />
      </div>
      <div className="grid grid-cols-1 gap-(--section-gap) xl:grid-cols-2">
        <PengajuanEdit />
        <LogTerbaru />
      </div>
    </div>
  );
}
