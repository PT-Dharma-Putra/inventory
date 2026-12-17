"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowDownRight, ArrowUpRight, ClipboardList, Layers } from "lucide-react";
import StatCard from "@/shared/components/StatCard";
import { useApiData } from "@/shared/lib/use-api-data";
import { useCan } from "@/domains/auth/user-context";
import { listItems } from "@/domains/inventory/api";
import { getInboundReport, getOutboundReport, getRequestsReport } from "../api";
import { gudangBasePath } from "../base-path";
import { todayIso } from "../date";
import { formatDate } from "@/shared/lib/format-date";
import DataTable from '@/shared/components/DataTable';
import StatusBadge from '@/shared/components/StatusBadge';

const fmt = (n: number) => n.toLocaleString("id-ID");

function TotalBarang({ base }: { base: string }) {
  const { data, error } = useApiData(() => listItems({ page: 1, pageSize: 1 }), "dash-items");
  return <StatCard label="Total Barang" value={data && fmt(data.summary?.totalJenis ?? data.total)} error={error} icon={Layers} tone="orange" href={`${base}/master/data-barang`} />;
}

function BarangMasukHariIni({ base }: { base: string }) {
  const today = todayIso();
  const { data, error } = useApiData(() => getInboundReport({ startDate: today, endDate: today, page: 1, pageSize: 1 }), `dash-in-${today}`);
  return <StatCard label="Barang Masuk Hari Ini" value={data && fmt(data.total)} error={error} icon={ArrowDownRight} tone="blue" href={`${base}/laporan/barang-masuk`} />;
}

function BarangKeluarHariIni({ base }: { base: string }) {
  const today = todayIso();
  const { data, error } = useApiData(() => getOutboundReport({ startDate: today, endDate: today, page: 1, pageSize: 1 }), `dash-out-${today}`);
  return <StatCard label="Barang Keluar Hari Ini" value={data && fmt(data.total)} error={error} icon={ArrowUpRight} tone="green" href={`${base}/laporan/barang-keluar`} />;
}

function PermintaanMenunggu({ base }: { base: string }) {
  const { data, error } = useApiData(() => getRequestsReport({ status: "PENDING", page: 1, pageSize: 1 }), "dash-req");
  return <StatCard label="Permintaan Material Menunggu" value={data && fmt(data.total)} error={error} icon={ClipboardList} tone="amber" href={`${base}/laporan/rekap-permintaan`} />;
}

interface Movement {
  key: string;
  date: string;
  createdAt: string;
  jenis: "Masuk" | "Keluar";
  barang: string;
  qty: number;
  ref: string;
}

async function loadMovements(): Promise<Movement[]> {
  const [inb, out] = await Promise.all([getInboundReport({ page: 1, pageSize: 5 }), getOutboundReport({ page: 1, pageSize: 5 })]);
  const rows: Movement[] = [
    ...inb.rows.map((r) => ({ key: `in-${r.id}`, date: r.date, createdAt: r.createdAt, jenis: "Masuk" as const, barang: r.itemName, qty: r.qtyArrived, ref: r.referenceNo ?? "-" })),
    ...out.rows.map((r) => ({ key: `out-${r.id}`, date: r.date, createdAt: r.createdAt, jenis: "Keluar" as const, barang: r.itemName, qty: r.lines.reduce((s, l) => s + l.qty, 0), ref: r.spk || "-" })),
  ];
  return rows.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
}

function PergerakanTerakhir({ canIn, canOut, base }: { canIn: boolean; canOut: boolean; base: string }) {
  const { data, loading, error } = useApiData(loadMovements, "dash-movements");
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
        <h2 className="text-lg font-bold text-gray-800">Pergerakan Terakhir</h2>
        <div className="flex gap-4 text-sm font-semibold">
          {canIn && <Link href={`${base}/laporan/barang-masuk`} className="text-primary hover:text-primary/80">Lihat semua masuk</Link>}
          {canOut && <Link href={`${base}/laporan/barang-keluar`} className="text-primary hover:text-primary/80">Lihat semua keluar</Link>}
        </div>
      </div>
      <div className="p-6 overflow-x-auto">
        {error ? (
          <p role="alert" className="text-sm text-red-600">{error}</p>
        ) : loading ? (
          <p className="text-sm text-gray-500">Memuat...</p>
        ) : !data?.length ? (
          <p className="text-sm text-gray-500">Belum ada pergerakan barang.</p>
        ) : (
          <DataTable
            rows={data}
            rowKey={(m) => m.key}
            columns={[
              { key: 'date', label: 'Tanggal', render: (m) => formatDate(m.date) },
              { key: 'jenis', label: 'Jenis', render: (m) => <StatusBadge tone={m.jenis === "Masuk" ? 'blue' : 'green'}>{m.jenis}</StatusBadge> },
              { key: 'barang', label: 'Barang', render: (m) => <span className="font-semibold text-gray-900">{m.barang}</span> },
              { key: 'qty', label: 'Qty', render: (m) => fmt(m.qty) },
              { key: 'ref', label: 'Referensi', render: (m) => m.ref },
            ]}
          />
        )}
      </div>
    </div>
  );
}

export default function GudangDashboard() {
  const canItems = useCan("item.view");
  const canReport = useCan("report.view");
  const base = gudangBasePath(usePathname());
  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="mb-8">
        <h1 className="text-xl font-bold tracking-tight text-gray-900 mb-2 uppercase">DASHBOARD GUDANG</h1>
        <p className="text-gray-500">Ringkasan stok, barang masuk dan keluar, serta permintaan material hari ini.</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {canItems && <TotalBarang base={base} />}
        {canReport && <BarangMasukHariIni base={base} />}
        {canReport && <BarangKeluarHariIni base={base} />}
        {canReport && <PermintaanMenunggu base={base} />}
      </div>
      {canReport && <PergerakanTerakhir canIn canOut base={base} />}
    </div>
  );
}
