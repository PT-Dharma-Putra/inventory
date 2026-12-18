"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import StatCard from "@/shared/components/StatCard";
import { useApiData } from "@/shared/lib/use-api-data";
import { useCan } from "@/domains/auth/user-context";
import { countInboundOn, countItems, countOutboundOn, countRequestsPending } from "@/shared/lib/dashboard-loaders";
import { getInboundReport, getOutboundReport } from "../api";
import { gudangBasePath } from "../base-path";
import { todayIso } from "../date";
import { formatDate } from "@/shared/lib/format-date";
import DataTable from '@/shared/components/DataTable';
import StatusBadge from '@/shared/components/StatusBadge';
import QueueCard from '@/shared/components/QueueCard';
import PageTitle from '@/shared/components/PageTitle';

const fmt = (n: number) => n.toLocaleString("id-ID");

function TotalBarang({ base }: { base: string }) {
  const { data, error } = useApiData(countItems, "dash-items");
  return <StatCard label="Total barang" value={data && fmt(data)} error={error} href={`${base}/master/data-barang`} />;
}

function BarangMasukHariIni({ base }: { base: string }) {
  const today = todayIso();
  const { data, error } = useApiData(() => countInboundOn(today), `dash-in-${today}`);
  return <StatCard label="Barang masuk hari ini" value={data && fmt(data)} error={error} href={`${base}/laporan/barang-masuk`} />;
}

function BarangKeluarHariIni({ base }: { base: string }) {
  const today = todayIso();
  const { data, error } = useApiData(() => countOutboundOn(today), `dash-out-${today}`);
  return <StatCard label="Barang keluar hari ini" value={data && fmt(data)} error={error} href={`${base}/laporan/barang-keluar`} />;
}

function PermintaanMenunggu({ base }: { base: string }) {
  const { data, error } = useApiData(countRequestsPending, "dash-req");
  return <StatCard label="Permintaan material menunggu" value={data && fmt(data)} error={error} href={`${base}/laporan/rekap-permintaan?status=PENDING`} />;
}

interface Movement {
  key: string;
  date: string;
  createdAt: string;
  jenis: "Masuk" | "Keluar";
  barang: string;
  qty: number;
  ref: string;
  href: string;
}

async function loadMovements(): Promise<Movement[]> {
  const [inb, out] = await Promise.all([getInboundReport({ page: 1, pageSize: 5 }), getOutboundReport({ page: 1, pageSize: 5 })]);
  const rows: Movement[] = [
    ...inb.rows.map((r) => ({ key: `in-${r.id}`, date: r.date, createdAt: r.createdAt, jenis: "Masuk" as const, barang: r.itemName, qty: r.qtyArrived, ref: r.referenceNo ?? "-", href: `/laporan/barang-masuk?detail=${r.id}` })),
    ...out.rows.map((r) => ({ key: `out-${r.id}`, date: r.date, createdAt: r.createdAt, jenis: "Keluar" as const, barang: r.itemName, qty: r.lines.reduce((s, l) => s + l.qty, 0), ref: r.spk || "-", href: `/laporan/barang-keluar?detail=${r.id}` })),
  ];
  return rows.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
}

function PergerakanTerakhir({ base }: { base: string }) {
  const router = useRouter();
  const { data, loading, error } = useApiData(loadMovements, "dash-movements");
  const actions = (
    <div className="flex gap-4 text-sm font-semibold">
      <Link href={`${base}/laporan/barang-masuk`} className="text-primary hover:text-primary/80">Semua barang masuk</Link>
      <Link href={`${base}/laporan/barang-keluar`} className="text-primary hover:text-primary/80">Semua barang keluar</Link>
    </div>
  );
  return (
    <QueueCard title="Pergerakan terakhir" actions={actions} loading={loading} error={error} hasRows={(data ?? []).length > 0} empty="Belum ada pergerakan barang.">
      <DataTable
        rows={data ?? []}
        rowKey={(m) => m.key}
        onRowClick={(m) => router.push(`${base}${m.href}`)}
        columns={[
          { key: 'date', label: 'Tanggal', render: (m) => formatDate(m.date) },
          { key: 'jenis', label: 'Jenis', render: (m) => <StatusBadge tone={m.jenis === "Masuk" ? 'blue' : 'green'}>{m.jenis}</StatusBadge> },
          { key: 'barang', label: 'Barang', grow: true, render: (m) => m.barang },
          { key: 'qty', label: 'Qty', align: 'right', render: (m) => fmt(m.qty) },
          { key: 'ref', label: 'Referensi', render: (m) => m.ref },
        ]}
      />
    </QueueCard>
  );
}

export default function GudangDashboard() {
  const canItems = useCan("item.view");
  const canReport = useCan("report.view");
  const base = gudangBasePath(usePathname());
  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
      <PageTitle title="Dashboard gudang" description="Ringkasan stok, barang masuk dan keluar, serta permintaan material hari ini." />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-(--section-gap) mb-(--section-gap)">
        {canItems && <TotalBarang base={base} />}
        {canReport && <BarangMasukHariIni base={base} />}
        {canReport && <BarangKeluarHariIni base={base} />}
        {canReport && <PermintaanMenunggu base={base} />}
      </div>
      {canReport && <PergerakanTerakhir base={base} />}
    </div>
  );
}
