"use client";

import React from "react";
import Link from "next/link";
import PageTitle from "@/shared/components/PageTitle";
import QueueCard from "@/shared/components/QueueCard";
import StatCard from "@/shared/components/StatCard";
import { useApiData } from "@/shared/lib/use-api-data";
import { todayIso } from "@/domains/inventory/date";
import { loadAllItems, countOutboundEditPending } from "@/shared/lib/dashboard-loaders";
import { relativeTime } from "@/shared/lib/relative-time";
import { Chip, LogTerbaru, fmt, type Stat } from "./ManajemenDashboard";
import { listAuditLogs, listBugReports, listDomains, listRoles, listUsers } from "../api";
import type { AuditLog } from "../types";

const EDIT_PATH = "/dashboard/superadmin/transaksi/pengajuan-edit-barang-keluar";
const BUG_PATH = "/dashboard/superadmin/laporan-masalah";
const USERS_PATH = "/dashboard/superadmin/users";
const BARANG_PATH = "/dashboard/superadmin/master/data-barang";
const LOG_PATH = "/dashboard/superadmin/log-aktivitas";

// Aktivitas 7 hari dibaca paling banyak 5 halaman x 100 baris; lebih dari itu dihitung dari yang terbaru.
const LOG_PAGES = 5;
const LOG_PAGE_SIZE = 100;
const NO_DIVISION = "Tanpa divisi";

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
  const lastActive = new Map(users.map((u) => [u.username, u.lastActiveAt]));
  const sorted = <K,>(m: Map<K, number>) => [...m].sort((a, b) => b[1] - a[1]);
  return {
    sampled: logs.length,
    total: first.total,
    tidakAktif,
    perDivisi: sorted(perDivisi).map(([label, value]) => ({ label, value })),
    topUsers: sorted(perUser).slice(0, 5).map(([label, value]) => ({ label, value, sub: `${domainOf.get(label) ?? NO_DIVISION} · aktif ${relativeTime(lastActive.get(label)).toLowerCase()}` })),
  };
}

type Usage = Awaited<ReturnType<typeof loadUsage>>;

function Bars({ rows }: { rows: { label: string; value: number; sub?: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-2 p-4">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[8rem_1fr_3rem] items-center gap-3 text-sm">
          <span className="truncate text-gray-700" title={r.sub ? `${r.label} (${r.sub})` : r.label}>{r.label}{r.sub && <span className="text-xs text-gray-400"> {r.sub}</span>}</span>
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
      {capped && <p className="px-4 pb-3 text-xs text-gray-500">Berdasarkan {fmt(usage.data!.sampled)} aktivitas terbaru dari {fmt(usage.data!.total)}.</p>}
    </QueueCard>
  );
}

// Dashboard superadmin (pemilik sistem): kesehatan sistem, akun, dan data master. Tiap blok dimuat sendiri.
export default function SuperadminDashboard() {
  const today = todayIso();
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

  const bug: Stat<number> = {
    data: bugOpen.data === undefined || bugProses.data === undefined ? undefined : bugOpen.data + bugProses.data,
    error: bugOpen.error || bugProses.error,
  };
  const chips: { label: string; stat: Stat<number>; href: string }[] = [
    { label: "pengajuan edit barang keluar menunggu", stat: edit, href: `${EDIT_PATH}?status=PENDING` },
    { label: "laporan masalah terbuka atau diproses", stat: bug, href: BUG_PATH },
    { label: "pengguna identitasnya belum lengkap", stat: incomplete, href: USERS_PATH },
    { label: "pengguna nonaktif", stat: inactive, href: USERS_PATH },
    { label: "pengguna tidak aktif > 30 hari", stat: { data: usage.data?.tidakAktif, error: usage.error }, href: USERS_PATH },
  ];

  const quality = [
    { label: "Barang tanpa kode", filter: "tanpa-kode", n: (l: NonNullable<typeof items.data>) => l.filter((i) => !i.code).length },
    { label: "Barang tanpa lokasi", filter: "tanpa-lokasi", n: (l: NonNullable<typeof items.data>) => l.filter((i) => i.locationId == null).length },
    { label: "Barang tanpa stok minimum", filter: "tanpa-minimum", n: (l: NonNullable<typeof items.data>) => l.filter((i) => !i.minimumStock).length },
    { label: "Barang tanpa foto", filter: "tanpa-foto", n: (l: NonNullable<typeof items.data>) => l.filter((i) => !i.photo).length },
  ];

  return (
    <div className="animate-in fade-in duration-500">
      <PageTitle title="Dashboard superadmin" description="Kondisi sistem: yang perlu diurus, akun dan peran, pemakaian tiap divisi, dan kualitas data master." />

      <section className="mb-(--section-gap) rounded-lg border border-gray-200 bg-white px-4 py-3">
        <h2 className="text-sm font-semibold text-gray-900">Perlu diurus</h2>
        <div className="mt-3 flex flex-wrap gap-2">{chips.map((c) => <Chip key={c.label} {...c} />)}</div>
      </section>

      <div className="mb-(--section-gap) grid grid-cols-1 gap-(--section-gap) sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Pengguna aktif" value={active.data !== undefined ? fmt(active.data) : undefined} error={active.error} href={USERS_PATH} />
        <StatCard label="Jumlah peran" value={roles.data !== undefined ? fmt(roles.data) : undefined} error={roles.error} href="/dashboard/superadmin/roles" />
        <StatCard label="Aktivitas hari ini" value={logToday.data !== undefined ? fmt(logToday.data) : undefined} error={logToday.error} href={LOG_PATH} />
        <StatCard label="Jumlah divisi" value={domains.data !== undefined ? fmt(domains.data) : undefined} error={domains.error} />
      </div>

      <div className="mb-(--section-gap) grid grid-cols-1 gap-(--section-gap) lg:grid-cols-2">
        <UsageCard title="Pemakaian per divisi (7 hari)" usage={usage} pick={(u) => u.perDivisi} empty="Belum ada aktivitas dalam 7 hari." />
        <UsageCard title="Pengguna paling aktif (7 hari)" usage={usage} pick={(u) => u.topUsers} empty="Belum ada aktivitas dalam 7 hari." />
      </div>

      <div className="mb-(--section-gap) grid grid-cols-1 gap-(--section-gap) lg:grid-cols-2">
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
          </ul>
        </QueueCard>
        <LogTerbaru />
      </div>
    </div>
  );
}
