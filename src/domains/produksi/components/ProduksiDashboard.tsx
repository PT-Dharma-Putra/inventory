"use client";

import React from "react";
import { useRouter } from "next/navigation";
import DataTable from "@/shared/components/DataTable";
import PageTitle from "@/shared/components/PageTitle";
import QueueCard from "@/shared/components/QueueCard";
import StatCard from "@/shared/components/StatCard";
import StatusBadge from "@/shared/components/StatusBadge";
import { useApiData } from "@/shared/lib/use-api-data";
import { formatDate } from "@/shared/lib/format-date";
import { useCan } from "@/domains/auth/user-context";
import { listItems } from "@/domains/inventory/api";
import { listPurchaseOrders } from "@/domains/purchasing/api";
import { PO_STATUS_LABEL, STATUS_TONE } from "@/domains/purchasing/components/POBarang";
import type { PurchaseOrderStatus } from "@/domains/purchasing/types";

const PO_PATH = "/dashboard/produksi/laporan/PO-barang";
const STATUSES: PurchaseOrderStatus[] = ["ISSUED", "PARTIALLY_RECEIVED", "RECEIVED"];

function PoCount({ status }: { status: PurchaseOrderStatus }) {
  const { data, error } = useApiData(() => listPurchaseOrders({ status, page: 1, pageSize: 1 }), `prod-po-${status}`);
  return <StatCard label={`PO ${PO_STATUS_LABEL[status].toLowerCase()}`} value={data?.total} error={error} href={PO_PATH} />;
}

function PoTerbaru() {
  const router = useRouter();
  const { data, loading, error } = useApiData(() => listPurchaseOrders({ page: 1, pageSize: 5 }), "prod-po-recent");
  const rows = data?.rows ?? [];
  return (
    <QueueCard title="PO barang terbaru" href={PO_PATH} loading={loading} error={error} hasRows={rows.length > 0} empty="Belum ada PO barang.">
      <DataTable
        rows={rows}
        rowKey={(r) => r.id}
        onRowClick={() => router.push(PO_PATH)}
        columns={[
          { key: "tgl", label: "Tanggal", render: (r) => formatDate(r.tanggalPo) },
          { key: "no", label: "Nomor PO", className: "font-semibold", render: (r) => r.nomorPo },
          { key: "supplier", label: "Supplier", render: (r) => r.supplierName },
          { key: "status", label: "Status", render: (r) => <StatusBadge tone={STATUS_TONE[r.status]}>{PO_STATUS_LABEL[r.status] ?? r.status}</StatusBadge> },
        ]}
      />
    </QueueCard>
  );
}

function TotalBarang() {
  const { data, error } = useApiData(() => listItems({ page: 1, pageSize: 1 }), "prod-items");
  return <StatCard label="Total barang" value={data && (data.summary?.totalJenis ?? data.total)} error={error} href="/dashboard/produksi/master/data-barang" />;
}

// Permintaan barang belum ada di sini: menunya disembunyikan (PERMINTAAN_BARANG_ENABLED mati).
export default function ProduksiDashboard() {
  const canItems = useCan("item.view");
  const canPo = useCan("purchase-order.view");
  return (
    <div className="animate-in fade-in duration-500">
      <PageTitle title="Dashboard produksi" description="Ringkasan barang dan PO barang yang sedang berjalan." />
      <div className="mb-(--section-gap) grid grid-cols-1 gap-(--section-gap) sm:grid-cols-2 lg:grid-cols-4">
        {canItems && <TotalBarang />}
        {canPo && STATUSES.map((s) => <PoCount key={s} status={s} />)}
      </div>
      {canPo && <PoTerbaru />}
    </div>
  );
}
