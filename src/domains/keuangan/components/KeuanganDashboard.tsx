"use client";

import React from "react";
import { useRouter } from "next/navigation";
import DataTable from "@/shared/components/DataTable";
import PageTitle from "@/shared/components/PageTitle";
import QueueCard from "@/shared/components/QueueCard";
import StatCard from "@/shared/components/StatCard";
import { useApiData } from "@/shared/lib/use-api-data";
import { useCan } from "@/domains/auth/user-context";
import { countRequestsPending, loadAnggaran, loadKeuangan } from "@/shared/lib/dashboard-loaders";
import { realisasiSpkDetailPath, realisasiSpkPath } from "@/domains/inventory/components/RealisasiSPK";
import { formatRupiah } from "@/domains/ppic/data/dokubah";

const DATA_BARANG = "/dashboard/keuangan/laporan/data-barang";
const PERMINTAAN = "/dashboard/keuangan/laporan/rekap-permintaan";

export default function KeuanganDashboard() {
  const router = useRouter();
  const canView = useCan("report.view");
  const { data, loading, error } = useApiData(() => loadKeuangan(), "keuangan-dash");
  const menunggu = useApiData(countRequestsPending, "keuangan-req");
  const canDokubah = useCan("dokubah.view");
  const anggaran = useApiData(loadAnggaran, "keuangan-anggaran");
  const a = anggaran.data;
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
      {canDokubah && (
        <div className="mt-(--section-gap)">
          <h2 className="mb-2 text-sm font-semibold text-gray-900">Anggaran vs realisasi</h2>
          <div className="mb-(--section-gap) grid grid-cols-1 gap-(--section-gap) sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Total anggaran" value={a && formatRupiah(a.totalAnggaran)} error={anggaran.error} />
            <StatCard label="Total realisasi" value={a && formatRupiah(a.totalRealisasi)} error={anggaran.error} />
            <StatCard label="Sisa anggaran" value={a && formatRupiah(a.sisa)} error={anggaran.error} />
            <StatCard label="SPK overbudget" value={a?.overbudget} error={anggaran.error} />
          </div>
          <QueueCard title="SPK dengan realisasi terbesar terhadap anggaran" loading={anggaran.loading} error={anggaran.error} hasRows={(a?.terbesar.length ?? 0) > 0} empty="Belum ada Dokubah disetujui.">
            <DataTable
              rows={a?.terbesar ?? []}
              rowKey={(r) => r.spk}
              columns={[
                { key: "spk", label: "No SPK", className: "font-semibold", render: (r) => r.spk },
                { key: "anggaran", label: "Anggaran", align: "right", render: (r) => formatRupiah(r.anggaran) },
                { key: "realisasi", label: "Realisasi", align: "right", render: (r) => formatRupiah(r.realisasi) },
                { key: "sisa", label: "Sisa", align: "right", render: (r) => <span className={r.anggaran - r.realisasi < 0 ? "text-red-600" : undefined}>{formatRupiah(r.anggaran - r.realisasi)}</span> },
                {
                  key: "persen", label: "Terpakai", align: "right", width: "140px",
                  render: (r) => {
                    const pct = r.anggaran > 0 ? Math.round((r.realisasi / r.anggaran) * 100) : null;
                    return pct === null ? "-" : (
                      <div className="flex items-center justify-end gap-2">
                        <div className="h-1 w-16 rounded bg-gray-100"><div className={`h-1 rounded ${pct > 100 ? "bg-red-500" : "bg-primary"}`} style={{ width: `${Math.min(pct, 100)}%` }} /></div>
                        <span className={pct > 100 ? "font-semibold text-red-600" : undefined}>{pct}%</span>
                      </div>
                    );
                  },
                },
              ]}
            />
          </QueueCard>
          <p className="mt-2 text-xs text-gray-500">SPK tanpa Dokubah tidak punya anggaran, jadi tidak muncul di sini.</p>
        </div>
      )}
    </div>
  );
}
