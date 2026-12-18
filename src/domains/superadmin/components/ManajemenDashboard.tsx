"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import DataTable from "@/shared/components/DataTable";
import PageTitle from "@/shared/components/PageTitle";
import QueueCard from "@/shared/components/QueueCard";
import StatCard from "@/shared/components/StatCard";
import StatusBadge from "@/shared/components/StatusBadge";
import { useApiData } from "@/shared/lib/use-api-data";
import { formatDateTime } from "@/shared/lib/format-date";
import { formatRupiah } from "@/domains/ppic/data/dokubah";
import { listOutboundEditRequests } from "@/domains/inventory/api";
import { todayIso } from "@/domains/inventory/date";
import type { ItemListRow } from "@/domains/inventory/types";
import { NAV_DIVISIONS } from "@/domains/auth/nav";
import { ICON_TONE } from "@/domains/auth/components/SidebarNav";
import {
  countApprovedWithoutPo, countInboundOn, countItems, countOutboundEditPending, countOutboundOn, countPo, countPurchaseRequests,
  countRequestsPending, listSiapPurchasing, loadAllItems, loadKeuangan, loadPoBulanIni,
} from "@/shared/lib/dashboard-loaders";
import { listAuditLogs, listBugReports } from "../api";
import type { AuditAction } from "../types";

const EDIT_PATH = "/dashboard/superadmin/transaksi/pengajuan-edit-barang-keluar";
const LOG_PATH = "/dashboard/superadmin/log-aktivitas";
const BARANG_PATH = "/dashboard/superadmin/master/data-barang";
const PEMBELIAN_PATH = "/dashboard/ppic/transaksi/permintaan-pembelian";
const REKAP_PEMBELIAN_PATH = "/dashboard/purchasing/laporan/rekap-pembelian";
export const fmt = (n: number) => n.toLocaleString("id-ID");
const ACTIONS: Record<AuditAction, { label: string; tone: "green" | "blue" | "red" | "amber" }> = {
  CREATE: { label: "Tambah", tone: "green" },
  UPDATE: { label: "Ubah", tone: "blue" },
  DELETE: { label: "Hapus", tone: "red" },
  CANCEL: { label: "Batal", tone: "amber" },
};

export type Stat<T> = { data?: T; error: string };

// Stock out (<= 0) or under its minimum; empty ones are counted separately from "below minimum".
const isEmpty = (i: ItemListRow) => i.stock <= 0;
const isLow = (i: ItemListRow) => i.stock > 0 && (i.minimumStock ?? 0) > 0 && i.stock < (i.minimumStock ?? 0);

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

export function LogTerbaru() {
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


export function Chip({ label, stat, href }: { label: string; stat: Stat<number>; href: string }) {
  const n = stat.data;
  return (
    <Link href={href} title={stat.error || undefined} className="flex items-center gap-2 rounded-md border border-gray-200 px-3 py-1.5 text-sm hover:border-primary">
      <span className={n ? "font-semibold text-gray-900" : "text-gray-400"}>{stat.error ? "-" : n === undefined ? "..." : fmt(n)}</span>
      <span className="text-gray-600">{label}</span>
    </Link>
  );
}

function Attention({ chips }: { chips: { label: string; stat: Stat<number>; href: string }[] }) {
  const settled = chips.every((c) => c.stat.data !== undefined || c.stat.error);
  const total = chips.reduce((s, c) => s + (c.stat.data ?? 0), 0);
  return (
    <section className="mb-(--section-gap) rounded-lg border border-gray-200 bg-white px-4 py-3">
      <div className="flex items-baseline gap-3">
        <h2 className="text-sm font-semibold text-gray-900">Perlu perhatian</h2>
        <p className="text-2xl font-semibold text-gray-900" aria-live="polite">{settled ? fmt(total) : "..."}</p>
        <p className="text-xs text-gray-500">hal menunggu tindakan di seluruh perusahaan</p>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {chips.map((c) => <Chip key={c.label} {...c} />)}
      </div>
    </section>
  );
}

function DivisionCard({ divKey, numbers }: { divKey: string; numbers: { label: string; stat: Stat<number | string> }[] }) {
  const div = NAV_DIVISIONS.find((d) => d.key === divKey);
  if (!div) return null;
  return (
    <div className="flex flex-col rounded-lg border border-gray-200 bg-white px-4 py-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div.icon className={`h-5 w-5 ${ICON_TONE[div.theme]}`} aria-hidden="true" />
          <h3 className="text-sm font-semibold text-gray-900">{div.label}</h3>
        </div>
        <Link href={`/dashboard/${div.key}`} aria-label={`Buka dashboard ${div.label}`} className="text-sm font-semibold text-primary hover:text-primary/80">Buka</Link>
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-2">
        {numbers.map((n) => (
          <div key={n.label}>
            <dd className="text-lg font-semibold text-gray-900">{n.stat.error ? "-" : n.stat.data ?? "..."}</dd>
            <dt className="text-xs text-gray-500">{n.label}</dt>
          </div>
        ))}
      </dl>
    </div>
  );
}

function StokKritis({ items }: { items: ReturnType<typeof useApiData<ItemListRow[]>> }) {
  const router = useRouter();
  const rows = (items.data ?? [])
    .filter((i) => isEmpty(i) || isLow(i))
    .sort((a, b) => (a.stock - (a.minimumStock ?? 0)) - (b.stock - (b.minimumStock ?? 0)))
    .slice(0, 10);
  return (
    <QueueCard title="Stok kritis" href={`${BARANG_PATH}?filter=di-bawah-minimum`} loading={items.loading} error={items.error} hasRows={rows.length > 0} empty="Tidak ada barang di bawah stok minimum.">
      <DataTable
        rows={rows}
        rowKey={(r) => r.id}
        onRowClick={(r) => router.push(`${BARANG_PATH}?detail=${r.id}`)}
        columns={[
          { key: "name", label: "Barang", className: "font-semibold", render: (r) => r.name },
          { key: "stock", label: "Stok", align: "right", render: (r) => <span className={isEmpty(r) ? "text-red-600" : ""}>{fmt(r.stock)} {r.unit}</span> },
          { key: "min", label: "Minimum", align: "right", render: (r) => (r.minimumStock ? fmt(r.minimumStock) : "-") },
          { key: "loc", label: "Lokasi", render: (r) => r.locationCode ?? "-" },
        ]}
      />
    </QueueCard>
  );
}

// Dashboard divisi Manajemen: one company-wide business overview. Every block loads on its own, so one failure never blanks the page.
export default function ManajemenDashboard() {
  const today = todayIso();
  const edit = useApiData(countOutboundEditPending, "mgmt-edit");
  const req = useApiData(countRequestsPending, "mgmt-req");
  const prSiap = useApiData(() => listSiapPurchasing().then((r) => r.length), "mgmt-pr-siap", undefined, 1000);
  const prRevisi = useApiData(() => countPurchaseRequests("revision_requested"), "mgmt-pr-revisi");
  const belumPo = useApiData(countApprovedWithoutPo, "mgmt-belum-po");
  const bug = useApiData(() => listBugReports({ status: "OPEN", pageSize: 1 }).then((r) => r.total), "mgmt-bug");
  const masuk = useApiData(() => countInboundOn(today), `mgmt-in-${today}`);
  const keluar = useApiData(() => countOutboundOn(today), `mgmt-out-${today}`);
  const po = useApiData(loadPoBulanIni, "mgmt-po-bulan");
  const totalBarang = useApiData(countItems, "mgmt-items-count");
  const poIssued = useApiData(() => countPo("ISSUED"), "mgmt-po-issued");
  const poPartial = useApiData(() => countPo("PARTIALLY_RECEIVED"), "mgmt-po-partial");
  const items = useApiData(loadAllItems, "mgmt-items-all");
  // Realisasi SPK is the heavy one: it starts only after the items finished (and reuses them).
  const ready = !items.loading;
  const keu = useApiData(() => (ready ? loadKeuangan(items.data) : new Promise<never>(() => {})), `mgmt-keu-${ready}`);

  const s = <T,>(r: { data?: T; error: string }): Stat<T> => ({ data: r.data, error: r.error });
  const itemStat = (fn: (list: ItemListRow[]) => number): Stat<number> => ({ data: items.data && fn(items.data), error: items.error });
  const kosong = itemStat((l) => l.filter(isEmpty).length);
  const rendah = itemStat((l) => l.filter(isLow).length);
  const num = (st: Stat<number>): Stat<string> => ({ data: st.data === undefined ? undefined : fmt(st.data), error: st.error });
  const rp = (v?: number): string | undefined => (v === undefined ? undefined : formatRupiah(v));
  const keuError = keu.error;

  return (
    <div className="animate-in fade-in duration-500">
      <PageTitle title="Dashboard manajemen" description="Ringkasan seluruh perusahaan: yang perlu ditindaklanjuti, angka bulan ini, dan kondisi tiap divisi." />

      <Attention
        chips={[
          { label: "pengajuan edit barang keluar", stat: s(edit), href: `${EDIT_PATH}?status=PENDING` },
          { label: "permintaan material menunggu", stat: s(req), href: "/dashboard/gudang/laporan/rekap-permintaan?status=PENDING" },
          { label: "permintaan pembelian menunggu purchasing", stat: s(prSiap), href: `${REKAP_PEMBELIAN_PATH}?status=pending` },
          { label: "permintaan pembelian perlu revisi", stat: s(prRevisi), href: `${PEMBELIAN_PATH}?status=revision_requested` },
          { label: "disetujui, belum dibuat PO", stat: s(belumPo), href: `${REKAP_PEMBELIAN_PATH}?status=approved` },
          { label: "laporan masalah terbuka", stat: s(bug), href: "/dashboard/superadmin/laporan-masalah?status=OPEN" },
          { label: "barang di bawah stok minimum", stat: rendah, href: `${BARANG_PATH}?filter=di-bawah-minimum` },
          { label: "barang stok kosong", stat: kosong, href: `${BARANG_PATH}?filter=stok-kosong` },
        ]}
      />

      <div className="mb-(--section-gap) grid grid-cols-1 gap-(--section-gap) sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Barang masuk hari ini" value={masuk.data && fmt(masuk.data)} error={masuk.error} href="/dashboard/gudang/laporan/barang-masuk" />
        <StatCard label="Barang keluar hari ini" value={keluar.data && fmt(keluar.data)} error={keluar.error} href="/dashboard/gudang/laporan/barang-keluar" />
        <StatCard label="PO bulan ini" value={po.data && fmt(po.data.total)} hint={po.data && `Total ${formatRupiah(po.data.grandTotal)}`} error={po.error} href="/dashboard/purchasing/transaksi/buat-po-barang" />
        <StatCard label="Nilai stok total" value={rp(keu.data?.nilaiStok)} error={keuError} href="/dashboard/keuangan/laporan/data-barang" />
        <StatCard label="Realisasi SPK" value={rp(keu.data?.totalRealisasi)} hint={keu.data && `${fmt(keu.data.jumlahSpk)} SPK`} error={keuError} href="/dashboard/keuangan/laporan/realisasi-spk" />
      </div>

      <h2 className="mb-2 text-sm font-semibold text-gray-900">Ringkasan per divisi</h2>
      <div className="mb-(--section-gap) grid grid-cols-1 gap-(--section-gap) md:grid-cols-2 xl:grid-cols-3">
        <DivisionCard divKey="gudang" numbers={[{ label: "Total barang", stat: { data: totalBarang.data && fmt(totalBarang.data), error: totalBarang.error } }, { label: "Masuk hari ini", stat: { data: masuk.data && fmt(masuk.data), error: masuk.error } }, { label: "Keluar hari ini", stat: { data: keluar.data && fmt(keluar.data), error: keluar.error } }]} />
        <DivisionCard divKey="gudang-barang-jadi" numbers={[{ label: "Total barang", stat: { data: totalBarang.data && fmt(totalBarang.data), error: totalBarang.error } }, { label: "Stok kosong", stat: num(kosong) }, { label: "Di bawah minimum", stat: num(rendah) }]} />
        <DivisionCard divKey="ppic" numbers={[{ label: "Perlu revisi", stat: num(s(prRevisi)) }, { label: "Menunggu purchasing", stat: num(s(prSiap)) }]} />
        <DivisionCard divKey="purchasing" numbers={[{ label: "Siap diproses", stat: num(s(prSiap)) }, { label: "Belum dibuat PO", stat: num(s(belumPo)) }, { label: "PO bulan ini", stat: { data: po.data && fmt(po.data.total), error: po.error } }]} />
        <DivisionCard divKey="keuangan" numbers={[{ label: "Nilai stok", stat: { data: rp(keu.data?.nilaiStok), error: keuError } }, { label: "Realisasi SPK", stat: { data: rp(keu.data?.totalRealisasi), error: keuError } }, { label: "Permintaan menunggu", stat: num(s(req)) }]} />
        <DivisionCard divKey="produksi" numbers={[{ label: "Total barang", stat: { data: totalBarang.data && fmt(totalBarang.data), error: totalBarang.error } }, { label: "PO diterbitkan", stat: num(s(poIssued)) }, { label: "PO sebagian diterima", stat: num(s(poPartial)) }]} />
      </div>

      <div className="mb-(--section-gap) grid grid-cols-1 gap-(--section-gap) lg:grid-cols-2">
        <StokKritis items={items} />
        <LogTerbaru />
      </div>
      <PengajuanEdit />
    </div>
  );
}
