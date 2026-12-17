"use client";

import React from "react";
import { useRouter } from "next/navigation";
import DataTable from "@/shared/components/DataTable";
import StatCard from "@/shared/components/StatCard";
import { useApiData } from "@/shared/lib/use-api-data";
import { fetchAllPages } from "@/shared/lib/fetch-all";
import { useCan } from "@/domains/auth/user-context";
import { listApprovals } from "@/domains/ppic/api";
import { PURCHASING_STEP } from "@/domains/ppic/data/pembelian";
import { formatRupiah } from "@/domains/ppic/data/dokubah";
import { listPurchaseOrders, listSuppliers } from "@/domains/purchasing/api";
import { formatDate } from "@/shared/lib/format-date";
import PageTitle from '@/shared/components/PageTitle';

const PO = "/dashboard/purchasing/transaksi/buat-po-barang";
const REKAP = "/dashboard/purchasing/laporan/rekap-pembelian";

const isoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const listSiapPurchasing = () => fetchAllPages((page, pageSize) => listApprovals({ type: "purchase-request", status: "pending", page, pageSize }))
  .then((rows) => rows.filter((a) => a.status === "pending" && a.currentStepOrder === PURCHASING_STEP));

function PendingCard() {
  const { data, error } = useApiData(listSiapPurchasing, "purchasing-siap-po", "Gagal memuat permintaan pembelian yang siap diproses.", 1000);
  return <StatCard label="Siap diproses" value={data?.length} error={error} href={REKAP} hint="Sudah disetujui PPIC" />;
}

function BelumPoCard() {
  const { data, error } = useApiData(
    () => listApprovals({ type: "purchase-request", status: "approved", hasPurchaseOrder: false, pageSize: 1 }).then((r) => r.total),
    "belum-po",
  );
  return <StatCard label="Disetujui, belum dibuat PO" value={data} error={error} href={REKAP} hint="Siap dibuatkan PO" />;
}

function PoBulanIniCard() {
  const { data, error } = useApiData(() => {
    const now = new Date();
    return listPurchaseOrders({ pageSize: 1, startDate: isoDate(new Date(now.getFullYear(), now.getMonth(), 1)), endDate: isoDate(now) });
  }, "po-bulan-ini");
  return <StatCard label="PO bulan ini" value={data?.total} error={error} hint="Purchase order dibuat bulan ini" href={PO} />;
}

function SupplierCard() {
  const { data, error } = useApiData(() => listSuppliers({ pageSize: 1 }), "suppliers");
  return <StatCard label="Total supplier" value={data?.total} error={error} href="/dashboard/purchasing/master/data-supplier" />;
}

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
    <div className="border-b border-gray-200 px-4 py-3">
      <h2 className="text-base font-semibold text-gray-900">{title}</h2>
    </div>
    <div className="overflow-x-auto">{children}</div>
  </div>
);

const Status = ({ loading, error, empty, text }: { loading: boolean; error: string; empty: boolean; text: string }) =>
  loading ? <p className="p-4 text-sm text-gray-500">Memuat...</p>
  : error ? <p role="alert" className="p-4 text-sm text-red-600">{error}</p>
  : empty ? <p className="p-4 text-sm text-gray-500">{text}</p>
  : null;

function PoTerbaru() {
  const router = useRouter();
  const { data, loading, error } = useApiData(() => listPurchaseOrders({ pageSize: 5 }), "po-terbaru");
  const rows = data?.rows ?? [];
  return (
    <Section title="PO terbaru">
      <Status loading={loading} error={error} empty={!rows.length} text="Belum ada purchase order." />
      {rows.length > 0 && (
        <DataTable
          rows={rows}
          rowKey={(p) => p.id}
          onRowClick={(p) => router.push(`${PO}?detail=${p.id}`)}
          columns={[
            { key: 'nomorPo', label: 'Nomor PO', render: (p) => p.nomorPo },
            { key: 'tanggal', label: 'Tanggal', render: (p) => formatDate(p.tanggalPo) },
            { key: 'supplier', label: 'Supplier', grow: true, render: (p) => p.supplierName },
            { key: 'grandTotal', label: 'Grand Total', align: 'right', render: (p) => formatRupiah(p.grandTotal) },
          ]}
        />
      )}
    </Section>
  );
}

function PerluTindakan() {
  const router = useRouter();
  const { data, loading, error } = useApiData(listSiapPurchasing, "purchasing-siap-po", "Gagal memuat permintaan pembelian yang siap diproses.", 1000);
  const rows = data?.slice(0, 5) ?? [];
  return (
    <Section title="Perlu tindakan">
      <Status loading={loading} error={error} empty={!rows.length} text="Tidak ada permintaan pembelian yang sudah disetujui PPIC dan siap diproses Purchasing." />
      {rows.length > 0 && (
        <DataTable
          rows={rows}
          rowKey={(a) => a.id}
          onRowClick={(a) => router.push(`${REKAP}/permintaan-pembelian/${a.id}`)}
          columns={[
            { key: 'tanggal', label: 'Tanggal', render: (a) => formatDate(a.payload?.tanggalPengajuan ?? a.createdAt) },
            { key: 'bagian', label: 'Bagian', grow: true, render: (a) => a.payload?.bagian ?? "-" },
          ]}
        />
      )}
    </Section>
  );
}

export default function PurchasingDashboard() {
  const canCreatePo = useCan("purchase-order.create");
  const canPo = useCan("purchase-order.view");
  const canSupplier = useCan("supplier.view");

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
      <PageTitle title="Dashboard purchasing" description="Pantau permintaan pembelian, purchase order, dan supplier." />

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-(--section-gap) mb-(--section-gap)">
        {canCreatePo && <PendingCard />}
        {canCreatePo && <BelumPoCard />}
        {canPo && <PoBulanIniCard />}
        {canSupplier && <SupplierCard />}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-(--section-gap)">
        {canPo && <PoTerbaru />}
        {canCreatePo && <PerluTindakan />}
      </div>
    </div>
  );
}
