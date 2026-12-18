"use client";

import React from "react";
import Link from "next/link";
import PageTitle from "@/shared/components/PageTitle";
import QueueCard from "@/shared/components/QueueCard";
import StatCard from "@/shared/components/StatCard";
import { useApiData } from "@/shared/lib/use-api-data";
import { todayIso } from "@/domains/inventory/date";
import { loadAllItems, countOutboundEditPending, useSystemStatus, type SystemState } from "@/shared/lib/dashboard-loaders";
import { relativeTime } from "@/shared/lib/relative-time";
import { LogTerbaru, fmt, type Stat } from "./ManajemenDashboard";
import { listAuditLogs, listBugReports, listDomains, listRoles, listUsers } from "../api";
import type { AuditLog } from "../types";
import type { SystemStatus } from "../api";

const EDIT_PATH = "/dashboard/superadmin/transaksi/pengajuan-edit-barang-keluar";
const BUG_PATH = "/dashboard/superadmin/laporan-masalah";
const USERS_PATH = "/dashboard/superadmin/users";
const BARANG_PATH = "/dashboard/superadmin/master/data-barang";
const LOG_PATH = "/dashboard/superadmin/log-aktivitas";

// Aktivitas 7 hari dibaca paling banyak 5 halaman x 100 baris; lebih dari itu dihitung dari yang terbaru.
const LOG_PAGES = 5;
const LOG_PAGE_SIZE = 100;
const NO_DIVISION = "Superadmin / tanpa divisi";

const isoDaysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// Satu pemuat untuk dua blok (per divisi dan pengguna teratas): log 7 hari + pengguna/peran/divisi untuk memetakan pengguna ke divisi.
async function loadUsage() {
  const params = { startDate: isoDaysAgo(6), endDate: todayIso(), pageSize: LOG_PAGE_SIZE };
  const first = await listAuditLogs({ ...params, page: 1 });
  const more = Math.min(Math.ceil(first.total / LOG_PAGE_SIZE), LOG_PAGES) - 1;
  const rest = await Promise.all(Array.from({ length: Math.max(0, more) }, (_, i) => listAuditLogs({ ...params, page: i + 2 })));
  const logs: AuditLog[] = [first, ...rest].flatMap((p) => p.rows);
  const [users, roles, domains] = await Promise.all([
    listUsers({ status: "all", pageSize: 100 }).then(async (p) => {
      const pages = Math.ceil(p.total / 100);
      const others = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, i) => listUsers({ status: "all", pageSize: 100, page: i + 2 })));
      return [p, ...others].flatMap((x) => x.rows);
    }),
    listRoles(),
    listDomains(),
  ]);
  const domainOf = new Map<string, string>();
  for (const u of users) {
    const role = roles.find((r) => r.id === u.roleId);
    domainOf.set(u.username, domains.find((d) => d.id === role?.domainId)?.name ?? NO_DIVISION);
  }
  const perDivisi = new Map<string, number>();
  const perUser = new Map<string, number>();
  for (const l of logs) {
    if (!l.username) continue;
    const div = domainOf.get(l.username) ?? NO_DIVISION;
    perDivisi.set(div, (perDivisi.get(div) ?? 0) + 1);
    perUser.set(l.username, (perUser.get(l.username) ?? 0) + 1);
  }
  const cutoff = Date.now() - 30 * 86400000;
  const tidakAktif = users.filter((u) => !u.deactivatedAt && new Date(u.lastActiveAt ?? u.createdAt ?? 0).getTime() < cutoff).length;
  const roleOf = new Map(users.map((u) => [u.username, u.roleName]));
  const lastActive = new Map(users.map((u) => [u.username, u.lastActiveAt]));
  const sorted = <K,>(m: Map<K, number>) => [...m].sort((a, b) => b[1] - a[1]);
  // Akun tanpa divisi (superadmin/admin) selalu paling bawah.
  const divisi = sorted(perDivisi).sort((a, b) => Number(a[0] === NO_DIVISION) - Number(b[0] === NO_DIVISION));
  return {
    sampled: logs.length,
    total: first.total,
    tidakAktif,
    perDivisi: divisi.map(([label, value]) => ({ label, value })),
    topUsers: sorted(perUser).slice(0, 5).map(([label, value]) => ({ label, value, sub: `${domainOf.get(label) === undefined || domainOf.get(label) === NO_DIVISION ? roleOf.get(label) ?? "Superadmin" : domainOf.get(label)} · aktif ${relativeTime(lastActive.get(label)).toLowerCase()}` })),
  };
}

type Usage = Awaited<ReturnType<typeof loadUsage>>;

function Bars({ rows }: { rows: { label: string; value: number; sub?: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-2 p-4">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[10rem_1fr_3rem] items-center gap-3 text-sm">
          <span className="text-gray-700"><span className="block break-words">{r.label}</span>{r.sub && <span className="block text-xs text-gray-400">{r.sub}</span>}</span>
          <div className="h-2 rounded bg-gray-100"><div className="h-2 rounded bg-primary" style={{ width: `${(r.value / max) * 100}%` }} /></div>
          <span className="text-right font-semibold text-gray-900">{fmt(r.value)}</span>
        </li>
      ))}
    </ul>
  );
}

function UsageCard({ title, usage, pick, empty }: { title: string; usage: ReturnType<typeof useApiData<Usage>>; pick: (u: Usage) => { label: string; value: number; sub?: string }[]; empty: string }) {
  const rows = usage.data ? pick(usage.data) : [];
  const capped = usage.data && usage.data.total > usage.data.sampled;
  return (
    <QueueCard title={title} href={LOG_PATH} loading={usage.loading} error={usage.error} hasRows={rows.length > 0} empty={empty}>
      <Bars rows={rows} />
      {rows.length === 1 && rows[0].label === NO_DIVISION && <p className="px-4 pb-3 text-xs text-gray-500">Belum ada aktivitas divisi dalam 7 hari.</p>}
      {capped && <p className="px-4 pb-3 text-xs text-gray-500">Berdasarkan {fmt(usage.data!.sampled)} aktivitas terbaru dari {fmt(usage.data!.total)}.</p>}
    </QueueCard>
  );
}

const EXPECTED_TZ = "Asia/Jakarta";
const RESTART_MS = 10 * 60 * 1000;

const dateId = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "-");
const short = (c: string | null | undefined) => (c ? c.slice(0, 7) : null);
const bytes = (n: number) => (n < 1024 ** 2 ? `${fmt(Math.round(n / 1024))} KB` : n < 1024 ** 3 ? `${(n / 1024 ** 2).toFixed(1)} MB` : `${(n / 1024 ** 3).toFixed(2)} GB`);
const uptime = (s: number) => (s < 3600 ? `${Math.max(1, Math.floor(s / 60))} menit` : s < 86400 ? `${Math.floor(s / 3600)} jam` : `${Math.floor(s / 86400)} hari ${Math.floor((s % 86400) / 3600)} jam`);

const FE = { version: process.env.NEXT_PUBLIC_APP_VERSION || null, commit: process.env.NEXT_PUBLIC_GIT_COMMIT || null, builtAt: process.env.NEXT_PUBLIC_BUILD_TIME || null };

// Hal yang benar-benar janggal pada sistem; kosong = tidak ada yang perlu disebut.
function anomalies(s: SystemStatus): { restart: boolean; timezone: boolean; commit: boolean } {
  return {
    restart: s.uptimeSeconds * 1000 < RESTART_MS,
    timezone: s.timezone.name !== EXPECTED_TZ,
    commit: !!(FE.commit && s.version.commit && short(FE.commit) !== short(s.version.commit)),
  };
}

type Alert = { key: string; text: string; href?: string; tone: "red" | "amber" };

function AlertRow({ a }: { a: Alert }) {
  const cls = a.tone === "red" ? "border-red-200 bg-red-50 text-red-800" : "border-amber-200 bg-amber-50 text-amber-900";
  const body = <span className="text-sm font-semibold">{a.text}</span>;
  return a.href
    ? <Link href={a.href} className={`flex items-center justify-between rounded-md border px-3 py-2 hover:brightness-95 ${cls}`}>{body}<span className="text-sm">Buka</span></Link>
    : <div role="alert" className={`rounded-md border px-3 py-2 ${cls}`}>{body}</div>;
}

// Tier 1+2: satu kartu status; keadaan keseluruhan di kiri, fakta ringkas di kanan, tindakan di bawahnya.
function StatusCard({ sys, alerts, settled }: { sys: SystemState; alerts: Alert[]; settled: boolean }) {
  const red = alerts.some((a) => a.tone === "red");
  const state = !settled ? { text: "Memeriksa...", dot: "bg-gray-300", cls: "text-gray-600" }
    : red ? { text: "Ada gangguan", dot: "bg-red-500", cls: "text-red-700" }
    : alerts.length ? { text: "Perlu perhatian", dot: "bg-amber-500", cls: "text-amber-700" }
    : { text: "Semua normal", dot: "bg-green-500", cls: "text-green-700" };
  const ok = sys.kind === "ok" ? sys.status : null;
  return (
    <section className="mb-(--section-gap) rounded-lg border border-gray-200 bg-white px-4 py-3" aria-label="Status sistem">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        <p className={`flex items-center gap-2 text-sm font-semibold ${state.cls}`} aria-live="polite"><span className={`h-2 w-2 rounded-full ${state.dot}`} />{state.text}</p>
        {ok && (
          <p className="text-sm text-gray-600">
            API {ok.api.status === "ok" ? "normal" : "bermasalah"} · Database {ok.database.status === "down" ? "tidak terhubung" : `${ok.database.latencyMs} ms`} · Uptime {uptime(ok.uptimeSeconds)} (sejak {dateId(ok.startedAt)})
          </p>
        )}
      </div>
      {alerts.length > 0 && <div className="mt-3 space-y-2" aria-label="Perlu tindakan">{alerts.map((a) => <AlertRow key={a.key} a={a} />)}</div>}
    </section>
  );
}

// Tier 3: referensi, kecil dan redup; keanehan saja yang diberi warna.
function SystemInfo({ sys, counts }: { sys: SystemState; counts: { roles?: number; domains?: number } }) {
  if (sys.kind !== "ok") return null;
  const s = sys.status;
  const an = anomalies(s);
  const feCommit = short(FE.commit);
  const beCommit = short(s.version.commit);
  const rows: { label: string; value: string; warn?: string }[] = [
    { label: "Versi FE", value: `${FE.version ?? "-"}${feCommit ? ` (${feCommit})` : ""}` },
    { label: "Versi BE", value: `${s.version.be ?? "-"}${beCommit ? ` (${beCommit})` : ""}`, warn: an.commit ? "Commit FE dan BE berbeda" : undefined },
    { label: "Waktu build", value: `FE ${dateId(FE.builtAt)} / BE ${dateId(s.version.builtAt)}` },
    { label: "Node", value: s.node },
    { label: "Waktu server", value: `${dateId(s.serverTime)} (${s.timezone.name})`, warn: an.timezone ? `Zona waktu bukan ${EXPECTED_TZ}` : undefined },
    { label: "Uptime BE", value: uptime(s.uptimeSeconds), warn: an.restart ? "Baru restart" : undefined },
    { label: "Migrasi terakhir", value: s.migration ? `${dateId(s.migration.createdAt)} (${s.migration.count} migrasi)` : "-" },
    { label: "Penyimpanan foto", value: s.storage ? `${bytes(s.storage.uploadsBytes)}, ${fmt(s.storage.files)} berkas` : "-" },
    { label: "Peran / divisi", value: `${counts.roles ?? "-"} / ${counts.domains ?? "-"}` },
  ];
  return (
    // Kartu biasa seperti bagian lain; posisinya paling bawah yang menandai prioritasnya, bukan gaya yang berbeda.
    <div className="mt-(--section-gap)">
      <QueueCard title="Informasi sistem" hasRows>
        <dl className="grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((r) => (
            <div key={r.label} className="flex items-baseline justify-between gap-3 border-b border-gray-100 px-4 py-2.5 text-sm">
              <dt className="text-gray-500">{r.label}</dt>
              <dd className="text-right text-gray-900">{r.value}{r.warn && <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-800">{r.warn}</span>}</dd>
            </div>
          ))}
        </dl>
      </QueueCard>
    </div>
  );
}

// Dashboard superadmin (pemilik sistem), berurutan menurut hierarki informasi:
// 1) Status dan tindakan, 2) Aktivitas, 3) Informasi sistem. Tiap blok dimuat sendiri.
export default function SuperadminDashboard() {
  const today = todayIso();
  const sys = useSystemStatus();
  const edit = useApiData(countOutboundEditPending, "sa-edit");
  const bugOpen = useApiData(() => listBugReports({ status: "OPEN", pageSize: 1 }).then((r) => r.total), "sa-bug-open");
  const bugProses = useApiData(() => listBugReports({ status: "DIPROSES", pageSize: 1 }).then((r) => r.total), "sa-bug-proses");
  const incomplete = useApiData(() => listUsers({ identity: "incomplete", pageSize: 1 }).then((r) => r.total), "sa-user-incomplete");
  const inactive = useApiData(() => listUsers({ status: "inactive", pageSize: 1 }).then((r) => r.total), "sa-user-inactive");
  const active = useApiData(() => listUsers({ pageSize: 1 }).then((r) => r.total), "sa-user-active");
  const roles = useApiData(() => listRoles().then((r) => r.length), "sa-roles");
  const domains = useApiData(() => listDomains().then((r) => r.length), "sa-domains");
  const logToday = useApiData(() => listAuditLogs({ startDate: today, endDate: today, pageSize: 1 }).then((r) => r.total), `sa-log-${today}`);
  const usage = useApiData(loadUsage, "sa-usage");
  const items = useApiData(loadAllItems, "sa-items");

  const bugCount = bugOpen.data === undefined || bugProses.data === undefined ? undefined : bugOpen.data + bugProses.data;
  const alerts: Alert[] = [];
  if (sys.kind === "unreachable") alerts.push({ key: "api", text: "Server tidak dapat dihubungi", tone: "red" });
  if (sys.kind === "ok" && sys.status.database.status === "down") alerts.push({ key: "db", text: "Database tidak terhubung", tone: "red" });
  if (sys.kind === "ok" && sys.status.database.status === "slow") alerts.push({ key: "db", text: `Database lambat (${sys.status.database.latencyMs} ms)`, tone: "amber" });
  if (edit.data) alerts.push({ key: "edit", text: `${fmt(edit.data)} pengajuan edit barang keluar menunggu persetujuan`, href: `${EDIT_PATH}?status=PENDING`, tone: "amber" });
  if (bugCount) alerts.push({ key: "bug", text: `${fmt(bugCount)} laporan masalah terbuka atau diproses`, href: BUG_PATH, tone: "amber" });
  const settled = sys.kind !== "loading" && [edit, bugOpen, bugProses].every((r) => r.data !== undefined || r.error);

  const quality = [
    { label: "Barang tanpa kode", filter: "tanpa-kode", n: (l: NonNullable<typeof items.data>) => l.filter((i) => !i.code).length },
    { label: "Barang tanpa lokasi", filter: "tanpa-lokasi", n: (l: NonNullable<typeof items.data>) => l.filter((i) => i.locationId == null).length },
    { label: "Barang tanpa stok minimum", filter: "tanpa-minimum", n: (l: NonNullable<typeof items.data>) => l.filter((i) => !i.minimumStock).length },
    { label: "Barang tanpa foto", filter: "tanpa-foto", n: (l: NonNullable<typeof items.data>) => l.filter((i) => !i.photo).length },
  ];
  const idle: Stat<number> = { data: usage.data?.tidakAktif, error: usage.error };

  return (
    <div className="animate-in fade-in duration-500">
      <PageTitle title="Dashboard superadmin" description="Kondisi sistem: yang perlu ditindak, kesehatan dan aktivitas, lalu informasi sistem." />

      <StatusCard sys={sys} alerts={alerts} settled={settled} />

      <div className="mb-(--section-gap) grid grid-cols-1 gap-(--section-gap) sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Pengguna aktif" value={active.data !== undefined ? fmt(active.data) : undefined} error={active.error} href={USERS_PATH} />
        <StatCard label="Aktivitas hari ini" value={logToday.data !== undefined ? fmt(logToday.data) : undefined} error={logToday.error} href={LOG_PATH} />
        <StatCard label="Tidak aktif > 30 hari" value={idle.data !== undefined ? fmt(idle.data) : undefined} error={idle.error} href={USERS_PATH} />
        <StatCard label="Akun nonaktif" value={inactive.data !== undefined ? fmt(inactive.data) : undefined} error={inactive.error} href={USERS_PATH} />
      </div>

      <div className="mb-(--section-gap) grid grid-cols-1 items-start gap-(--section-gap) lg:grid-cols-2">
        <UsageCard title="Pemakaian per divisi (7 hari)" usage={usage} pick={(u) => u.perDivisi} empty="Belum ada aktivitas dalam 7 hari." />
        <UsageCard title="Pengguna paling aktif (7 hari)" usage={usage} pick={(u) => u.topUsers} empty="Belum ada aktivitas dalam 7 hari." />
      </div>

      <div className="mb-(--section-gap) grid grid-cols-1 items-start gap-(--section-gap) lg:grid-cols-2">
        <QueueCard title="Kualitas data master" href={BARANG_PATH} loading={items.loading} error={items.error} hasRows empty="">
          <ul className="divide-y divide-gray-100">
            {quality.map((q) => {
              const n = items.data && q.n(items.data);
              return (
                <li key={q.label}>
                  <Link href={`${BARANG_PATH}?filter=${q.filter}`} className="flex items-center justify-between px-4 py-2.5 text-sm hover:bg-gray-50">
                    <span className="text-gray-700">{q.label}</span>
                    <span className={n ? "font-semibold text-gray-900" : "text-gray-400"}>{fmt(n ?? 0)}</span>
                  </Link>
                </li>
              );
            })}
            <li>
              <Link href={`${USERS_PATH}?identity=incomplete`} className="flex items-center justify-between px-4 py-2.5 text-sm hover:bg-gray-50">
                <span className="text-gray-700">Pengguna identitas belum lengkap</span>
                <span className={incomplete.data ? "font-semibold text-gray-900" : "text-gray-400"}>{incomplete.error ? "-" : fmt(incomplete.data ?? 0)}</span>
              </Link>
            </li>
          </ul>
        </QueueCard>
        <LogTerbaru limit={5} />
      </div>

      <SystemInfo sys={sys} counts={{ roles: roles.data, domains: domains.data }} />
    </div>
  );
}
