"use client";

import React from "react";
import { useRouter } from "next/navigation";
import DataTable from "@/shared/components/DataTable";
import PageTitle from "@/shared/components/PageTitle";
import QueueCard from "@/shared/components/QueueCard";
import StatCard from "@/shared/components/StatCard";
import { useApiData } from "@/shared/lib/use-api-data";
import { useCan } from "@/domains/auth/user-context";
import { countRequestsPending, loadKeuangan } from "@/shared/lib/dashboard-loaders";
import { realisasiSpkDetailPath, realisasiSpkPath } from "@/domains/inventory/components/RealisasiSPK";
import { formatRupiah } from "@/domains/ppic/data/dokubah";

const DATA_BARANG = "/dashboard/keuangan/laporan/data-barang";
const PERMINTAAN = "/dashboard/keuangan/laporan/rekap-permintaan";

export default function KeuanganDashboard() {
  const router = useRouter();
  const canView = useCan("report.view");
  const { data, loading, error } = useApiData(() => loadKeuangan(), "keuangan-dash");
  const menunggu = useApiData(countRequestsPending, "keuangan-req");
  const rows = data?.terbesar ?? [];
  if (!canView) return <p role="alert" className="text-sm text-gray-600">Anda tidak memiliki izin untuk melihat dashboard Keuangan.</p>;
  return (
    <div className="animate-in fade-in duration-500">
      <PageTitle title="Dashboard keuangan" description="Ringkasan realisasi SPK, nilai stok barang, dan permintaan yang menunggu." />
      <div className="mb-(--section-gap) grid grid-cols-1 gap-(--section-gap) sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="SPK terealisasi" value={data?.jumlahSpk} error={error} href={realisasiSpkPath} />
        <StatCard label="Total realisasi" value={data && formatRupiah(data.totalRealisasi)} error={error} href={realisasiSpkPath} />
        <StatCard label="Nilai stok barang" value={data && formatRupiah(data.nilaiStok)} error={error} href={DATA_BARANG} />
        <StatCard label="Permintaan menunggu" value={menunggu.data} error={menunggu.error} href={PERMINTAAN} />
      </div>
      <QueueCard title="Realisasi SPK terbesar" href={realisasiSpkPath} loading={loading} error={error} hasRows={rows.length > 0} empty="Belum ada realisasi SPK.">
        <DataTable
          rows={rows}
          rowKey={(r) => r.spk}
          onRowClick={(r) => router.push(realisasiSpkDetailPath(r.spk))}
          columns={[
            { key: "spk", label: "No SPK", className: "font-semibold", render: (r) => r.spk },
            { key: "client", label: "Client", render: (r) => r.client },
            { key: "realisasi", label: "Realisasi", align: "right", render: (r) => formatRupiah(r.realisasi) },
          ]}
        />
      </QueueCard>
    </div>
  );
}
