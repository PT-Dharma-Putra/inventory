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
import { ArrowRight } from "lucide-react";
import { NAV_DIVISIONS, isNavVisible } from "@/domains/auth/nav";
import { useAuthUser } from "@/domains/auth/user-context";
import { tableLabel } from "./LogAktivitas";
import { formatRupiahRingkas } from "@/shared/lib/format-rupiah";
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

// Kode/nama barang dari isi log bila ada (nilai baru dulu, lalu lama).
const recordName = (r: { newValues: unknown; oldValues: unknown }) => {
  for (const v of [r.newValues, r.oldValues]) {
    const o = v && typeof v === "object" ? (v as Record<string, unknown>) : null;
    const s = o && (o.code || o.name || o.noTransaksi || o.username);
    if (typeof s === "string" && s) return s;
  }
  return null;
};

export function LogTerbaru({ limit = 10 }: { limit?: number }) {
  const router = useRouter();
  const { data, loading, error } = useApiData(() => listAuditLogs({ pageSize: limit }), `mgmt-logs-${limit}`);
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
          { key: "table", label: "Data", render: (r) => <>{tableLabel(r.tableName)} <span className="text-gray-400">{recordName(r) ?? `#${r.recordId}`}</span></> },
        ]}
      />
    </QueueCard>
  );
}


export type Chip = { label: string; stat: Stat<number>; href: string };

// Tier 1: only what needs action (non-zero, biggest first). All zero = one calm line, like the Superadmin dashboard.
function Attention({ chips }: { chips: Chip[] }) {
  const settled = chips.every((c) => c.stat.data !== undefined || c.stat.error);
  const open = chips.filter((c) => c.stat.data).sort((a, b) => (b.stat.data ?? 0) - (a.stat.data ?? 0));
  const failed = chips.filter((c) => c.stat.error);
  const total = open.reduce((n, c) => n + (c.stat.data ?? 0), 0);
  return (
    <section className="mb-(--section-gap)" aria-label="Perlu perhatian">
      <h2 className="mb-2 text-sm font-semibold text-gray-900">Perlu perhatian{total > 0 && <span className="ml-2 font-normal text-gray-500">{fmt(total)} hal menunggu tindakan</span>}</h2>
      {open.length === 0 && failed.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-gray-600" aria-live="polite">
          <span className={`h-2 w-2 rounded-full ${settled ? "bg-green-500" : "bg-gray-300"}`} />
          {settled ? "Semua normal" : "Memeriksa..."}
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {open.map((c) => (
            <Link key={c.label} href={c.href} className="flex items-center gap-2 rounded-md border border-gray-200 bg-white px-3 py-1.5 text-sm hover:border-primary">
              <span className="font-semibold text-gray-900">{fmt(c.stat.data ?? 0)}</span>
              <span className="text-gray-600">{c.label}</span>
            </Link>
          ))}
          {failed.map((c) => (
            <span key={c.label} title={c.stat.error} className="rounded-md border border-gray-200 px-2 py-1 text-xs text-gray-400">{c.label}: gagal dimuat</span>
          ))}
        </div>
      )}
    </section>
  );
}

type DivNumber = { label: string; stat: Stat<number | string>; title?: string };

// Same layout for every division: header with a small "Buka" link, then up to three numbers in fixed columns.
function DivisionCard({ divKey, numbers }: { divKey: string; numbers: DivNumber[] }) {
  const div = NAV_DIVISIONS.find((d) => d.key === divKey);
  if (!div) return null;
  return (
    <div className="flex h-full flex-col rounded-lg border border-gray-200 bg-white px-4 py-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div.icon className={`h-5 w-5 ${ICON_TONE[div.theme]}`} aria-hidden="true" />
          <h3 className="text-sm font-semibold text-gray-900">{div.label}</h3>
        </div>
        <Link href={`/dashboard/${div.key}`} aria-label={`Buka dashboard ${div.label}`} className="flex items-center gap-0.5 text-xs font-semibold text-primary hover:text-primary/80">
          Buka<ArrowRight className="size-3" aria-hidden />
        </Link>
      </div>
      <dl className="mt-3 grid grid-cols-3 items-start gap-3">
        {numbers.slice(0, 3).map((n) => (
          <div key={n.label} className="min-w-0">
            <dd title={n.title} className="truncate text-xl font-semibold text-gray-900">{n.stat.error ? "-" : n.stat.data ?? "..."}</dd>
            <dt className="mt-0.5 text-xs leading-snug text-gray-500">{n.label}</dt>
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

const NEVER = () => new Promise<never>(() => {});
const KPI_MASUK = "/dashboard/gudang/laporan/barang-masuk";
const KPI_KELUAR = "/dashboard/gudang/laporan/barang-keluar";
const REQ_PATH = "/dashboard/gudang/laporan/rekap-permintaan";
const PO_PATH = "/dashboard/purchasing/transaksi/buat-po-barang";
const STOK_PATH = "/dashboard/keuangan/laporan/data-barang";
const SPK_PATH = "/dashboard/keuangan/laporan/realisasi-spk";
const BUG_PATH = "/dashboard/superadmin/laporan-masalah";

// Dashboard divisi Manajemen: one company-wide business overview. Every block loads on its own, so one failure never blanks the page.
// Anything whose menu is hidden from the sidebar (isNavVisible) is neither shown nor loaded.
export default function ManajemenDashboard() {
  const today = todayIso();
  const user = useAuthUser();
  const vis = (href: string) => isNavVisible(href, user);
  // A hidden block never calls its API: the fetcher just never settles.
  const gate = <T,>(href: string, fn: () => Promise<T>) => (vis(href) ? fn : NEVER);
  const edit = useApiData(gate(EDIT_PATH, countOutboundEditPending), "mgmt-edit");
  const req = useApiData(gate(REQ_PATH, countRequestsPending), "mgmt-req");
  const prSiap = useApiData(gate(REKAP_PEMBELIAN_PATH, () => listSiapPurchasing().then((r) => r.length)), "mgmt-pr-siap", undefined, 1000);
  const prRevisi = useApiData(gate(PEMBELIAN_PATH, () => countPurchaseRequests("revision_requested")), "mgmt-pr-revisi");
  const belumPo = useApiData(gate(REKAP_PEMBELIAN_PATH, countApprovedWithoutPo), "mgmt-belum-po");
  const bug = useApiData(gate(BUG_PATH, () => listBugReports({ status: "OPEN", pageSize: 1 }).then((r) => r.total)), "mgmt-bug");
  const masuk = useApiData(gate(KPI_MASUK, () => countInboundOn(today)), `mgmt-in-${today}`);
  const keluar = useApiData(gate(KPI_KELUAR, () => countOutboundOn(today)), `mgmt-out-${today}`);
  const po = useApiData(gate(PO_PATH, loadPoBulanIni), "mgmt-po-bulan");
  const totalBarang = useApiData(countItems, "mgmt-items-count");
  const poIssued = useApiData(() => countPo("ISSUED"), "mgmt-po-issued");
  const poPartial = useApiData(() => countPo("PARTIALLY_RECEIVED"), "mgmt-po-partial");
  const items = useApiData(loadAllItems, "mgmt-items-all");
  // Realisasi SPK is the heavy one: it starts only after the items finished (and reuses them).
  const ready = !items.loading;
  const keu = useApiData(() => (ready ? loadKeuangan(items.data) : NEVER()), `mgmt-keu-${ready}`);

  const s = <T,>(r: { data?: T; error: string }): Stat<T> => ({ data: r.data, error: r.error });
  const itemStat = (fn: (list: ItemListRow[]) => number): Stat<number> => ({ data: items.data && fn(items.data), error: items.error });
  const kosong = itemStat((l) => l.filter(isEmpty).length);
  const rendah = itemStat((l) => l.filter(isLow).length);
  const num = (st: Stat<number>): DivNumber["stat"] => ({ data: st.data === undefined ? undefined : fmt(st.data), error: st.error });
  const rp = (label: string, v: number | undefined, error: string): DivNumber => ({ label, stat: { data: v === undefined ? undefined : formatRupiahRingkas(v), error }, title: v === undefined ? undefined : formatRupiah(v) });
  const fmtStat = (r: { data?: number; error: string }): DivNumber["stat"] => ({ data: r.data === undefined ? undefined : fmt(r.data), error: r.error });
  const keuError = keu.error;

  const chips: Chip[] = [
    { label: "pengajuan edit barang keluar", stat: s(edit), href: `${EDIT_PATH}?status=PENDING` },
    { label: "permintaan material menunggu", stat: s(req), href: `${REQ_PATH}?status=PENDING` },
    { label: "permintaan pembelian menunggu purchasing", stat: s(prSiap), href: `${REKAP_PEMBELIAN_PATH}?status=pending` },
    { label: "permintaan pembelian perlu revisi", stat: s(prRevisi), href: `${PEMBELIAN_PATH}?status=revision_requested` },
    { label: "disetujui, belum dibuat PO", stat: s(belumPo), href: `${REKAP_PEMBELIAN_PATH}?status=approved` },
    { label: "laporan masalah terbuka", stat: s(bug), href: `${BUG_PATH}?status=OPEN` },
    { label: "barang di bawah stok minimum", stat: rendah, href: `${BARANG_PATH}?filter=di-bawah-minimum` },
    { label: "barang stok kosong", stat: kosong, href: `${BARANG_PATH}?filter=stok-kosong` },
  ].filter((c) => vis(c.href));

  const divisions: { key: string; numbers: DivNumber[] }[] = [
    { key: "gudang", numbers: [{ label: "Total barang", stat: fmtStat(totalBarang) }, { label: "Masuk hari ini", stat: fmtStat(masuk) }, { label: "Keluar hari ini", stat: fmtStat(keluar) }] },
    { key: "ppic", numbers: [{ label: "Perlu revisi", stat: num(s(prRevisi)) }, { label: "Menunggu purchasing", stat: num(s(prSiap)) }] },
    { key: "purchasing", numbers: [{ label: "Siap diproses", stat: num(s(prSiap)) }, { label: "Belum dibuat PO", stat: num(s(belumPo)) }, { label: "PO bulan ini", stat: fmtStat({ data: po.data?.total, error: po.error }) }] },
    { key: "keuangan", numbers: [rp("Nilai stok", keu.data?.nilaiStok, keuError), rp("Realisasi SPK", keu.data?.totalRealisasi, keuError)] },
    { key: "produksi", numbers: [{ label: "Total barang", stat: fmtStat(totalBarang) }, { label: "PO diterbitkan", stat: num(s(poIssued)) }, { label: "PO sebagian diterima", stat: num(s(poPartial)) }] },
  ].filter((d) => vis(`/dashboard/${d.key}`));

  return (
    <div className="animate-in fade-in duration-500">
      <PageTitle title="Dashboard manajemen" description="Ringkasan seluruh perusahaan: yang perlu ditindaklanjuti, angka bulan ini, dan kondisi tiap divisi." />

      {chips.length > 0 && <Attention chips={chips} />}

      <div className="mb-(--section-gap) grid grid-cols-1 gap-(--section-gap) sm:grid-cols-2 lg:grid-cols-5">
        {vis(KPI_MASUK) && <StatCard label="Barang masuk hari ini" value={masuk.data !== undefined ? fmt(masuk.data) : undefined} error={masuk.error} href={KPI_MASUK} />}
        {vis(KPI_KELUAR) && <StatCard label="Barang keluar hari ini" value={keluar.data !== undefined ? fmt(keluar.data) : undefined} error={keluar.error} href={KPI_KELUAR} />}
        {vis(PO_PATH) && <StatCard label="PO bulan ini" value={po.data && fmt(po.data.total)} hint={po.data && `Total ${formatRupiahRingkas(po.data.grandTotal)}`} title={po.data && formatRupiah(po.data.grandTotal)} error={po.error} href={PO_PATH} />}
        {vis(STOK_PATH) && <StatCard label="Nilai stok total" value={keu.data && formatRupiahRingkas(keu.data.nilaiStok)} title={keu.data && formatRupiah(keu.data.nilaiStok)} error={keuError} href={STOK_PATH} />}
        {vis(SPK_PATH) && <StatCard label="Realisasi SPK" value={keu.data && formatRupiahRingkas(keu.data.totalRealisasi)} title={keu.data && formatRupiah(keu.data.totalRealisasi)} hint={keu.data && `${fmt(keu.data.jumlahSpk)} SPK`} error={keuError} href={SPK_PATH} />}
      </div>

      <h2 className="mb-2 text-sm font-semibold text-gray-900">Ringkasan per divisi</h2>
      <div className="mb-(--section-gap) grid grid-cols-1 gap-(--section-gap) md:grid-cols-2 xl:grid-cols-3">
        {divisions.map((d) => <DivisionCard key={d.key} divKey={d.key} numbers={d.numbers} />)}
      </div>

      {(vis(BARANG_PATH) || vis(LOG_PATH)) && (
        <div className="mb-(--section-gap) grid grid-cols-1 gap-(--section-gap) lg:grid-cols-2">
          {vis(BARANG_PATH) && <StokKritis items={items} />}
          {vis(LOG_PATH) && <LogTerbaru />}
        </div>
      )}
      {vis(EDIT_PATH) && <PengajuanEdit />}
    </div>
  );
}
