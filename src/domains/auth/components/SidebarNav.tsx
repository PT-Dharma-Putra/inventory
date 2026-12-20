"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { visibleNav, NAV_DIVISIONS, type NavDivision, type NavGroup, type NavItem, type NavTheme } from "../nav";
import { dashboardPathFor } from "../api";
import { useNavBadges } from "../useNavBadges";
import type { AuthUser } from "../types";
import { ArrowLeftRight, Bell, BarChart3, BriefcaseBusiness, Building2, CheckCircle2, ChevronDown, Database, Folder, Settings, KeyRound, LayoutDashboard, MessageSquareWarning, ScrollText, Users, type LucideIcon } from "lucide-react";
import SelectField from "@/shared/components/SelectField";
import LaporMasalahButton from "./LaporMasalahButton";

const row = "flex h-9 items-center gap-3 rounded-lg px-3 text-sm transition-colors";
// Ketebalan menandai tingkat: menu atas font-medium, submenu biasa, halaman aktif font-semibold.
const itemClass = (active: boolean, top = false) =>
  `${row} ${active ? "bg-primary-tint text-primary font-semibold" : `text-gray-700 hover:bg-gray-200/60 ${top ? "font-medium" : ""}`}`;
const summaryRow = `${row} cursor-pointer list-none text-gray-700 font-medium hover:bg-gray-200/60 [&::-webkit-details-marker]:hidden`;
const chevron = "ml-auto h-4 w-4 shrink-0 text-gray-600 transition-transform group-open/section:-rotate-180";

const GROUP_ICON: Record<string, LucideIcon> = {
  "Master": Database, "Master data": Database, "Transaksi": ArrowLeftRight, "Laporan": BarChart3, "Persetujuan": CheckCircle2,
};

const checkActive = (currentPath: string, targetHref: string) => {
  if (currentPath === targetHref) return true;
  if (targetHref === "/dashboard") return false;
  return currentPath.startsWith(targetHref + "/");
};

interface Props {
  user: AuthUser;
  pathname: string;
  onNavigate?: () => void;
  // Ikon saja (sidebar diciutkan di desktop); tooltip lewat atribut title.
  rail?: boolean;
}

type Entry = { href: string; label: string; icon: LucideIcon; exact?: boolean };

export const ICON_TONE: Record<NavTheme, string> = {
  orange: "text-orange-600", rose: "text-rose-600", purple: "text-purple-600", teal: "text-teal-600",
  indigo: "text-indigo-600", emerald: "text-emerald-600", blue: "text-blue-600", fuchsia: "text-fuchsia-600",
};

const MANAJEMEN: NavDivision = { key: "manajemen", label: "Manajemen", icon: BriefcaseBusiness, theme: "fuchsia", anyOf: [], groups: [] };
const pickKey = (userId: number) => `navDivision:${userId}`;

function Badge({ n }: { n?: number }) {
  return n ? <span className="ml-auto shrink-0 rounded-full bg-primary px-1.5 text-[11px] leading-5 text-primary-foreground">{n}</span> : null;
}

export default function SidebarNav({ user, pathname, onNavigate, rail = false }: Props) {
  const router = useRouter();
  const divisions = visibleNav(user);
  const badges = useNavBadges(user);
  if (user.isSuperadmin || user.domainCode === "manajemen") divisions.push(MANAJEMEN);

  // Superadmin: "Master data" dan "Persetujuan" tetap di atas; sisanya lewat pemilih divisi.
  const adminGroups = user.isSuperadmin ? (NAV_DIVISIONS.find((d) => d.key === "superadmin")?.groups ?? []) : [];
  const pickable = user.isSuperadmin ? divisions.filter((d) => d.key !== "superadmin") : [];
  const pathDivision = pickable.find((d) => pathname === `/dashboard/${d.key}` || pathname.startsWith(`/dashboard/${d.key}/`))?.key;
  const [pickedState, setPicked] = useState(() => {
    let stored: string | null = null;
    try { stored = localStorage.getItem(pickKey(user.id)); } catch { /* no storage: fall back to the first division */ }
    return pathDivision ?? (pickable.some((d) => d.key === stored) ? stored! : pickable[0]?.key ?? "");
  });
  // Di halaman sebuah divisi, divisi itulah yang tampil; pemilih dipakai di halaman lain (mis. dashboard).
  const picked = pathDivision ?? pickedState;
  const pick = (key: string) => {
    setPicked(key);
    router.push(`/dashboard/${key}`);
    onNavigate?.();
    try { localStorage.setItem(pickKey(user.id), key); } catch { /* the choice just won't persist */ }
  };
  const chosen = pickable.find((d) => d.key === picked);

  const dashboardHref = dashboardPathFor(user);
  const home: Entry = { href: dashboardHref, label: "Dashboard", icon: LayoutDashboard, exact: true };
  const shared: Entry[] = [
    { href: "/dashboard/notifications", label: "Notifikasi", icon: Bell },
    { href: "/dashboard/daftar-proyek", label: "Daftar proyek", icon: Folder },
  ];
  // Pengaturan sistem superadmin: dilipat di bawah.
  const settings: Entry[] = user.isSuperadmin
    ? [
        { href: "/dashboard/superadmin/users", label: "Users", icon: Users },
        { href: "/dashboard/superadmin/roles", label: "Roles", icon: KeyRound },
        { href: "/dashboard/superadmin/log-aktivitas", label: "Log aktivitas", icon: ScrollText },
        { href: "/dashboard/superadmin/laporan-masalah", label: "Laporan masalah", icon: MessageSquareWarning },
        { href: "/dashboard/superadmin/pengaturan/profil-perusahaan", label: "Profil perusahaan", icon: Building2 },
      ]
    : [];
  // Satu item aktif: href terpanjang yang cocok di antara semua tautan yang tampil.
  const shown = [home, ...shared, ...settings].map((e) => e.href)
    .concat(adminGroups.flatMap((g) => g.items.map((i) => i.href)), (user.isSuperadmin ? (chosen?.groups ?? []) : divisions.flatMap((d) => d.groups)).flatMap((g) => g.items.map((i) => i.href)));
  const activeHref = shown.filter((h) => (h === "/dashboard/superadmin" || h === dashboardHref ? pathname === h : checkActive(pathname, h))).sort((x, y) => y.length - x.length)[0];

  const link = (e: Entry, top = false) => {
    const active = e.href === activeHref;
    const Icon = e.icon;
    return (
      <Link key={e.href} href={e.href} onClick={onNavigate} title={e.label} aria-label={rail ? e.label : undefined}
        className={`${itemClass(active, top)} ${rail ? "justify-center px-0" : ""}`}>
        <Icon className="h-5 w-5 shrink-0" />
        {!rail && <span className="truncate">{e.label}</span>}
      </Link>
    );
  };

  // Grup menu: baris lipat berikon; terbuka bila memuat item aktif (grup pertama bila tak ada yang aktif di divisi ini).
  const groupsOf = (groups: NavGroup[], firstOpen = false, tone = "") => {
    const anyActive = groups.some((g) => g.items.some((i) => i.href === activeHref));
    return groups.map((group, idx) => {
      const Icon = GROUP_ICON[group.title] ?? Folder;
      return (
        <details key={group.title} className="group/section" open={group.items.some((i) => i.href === activeHref) || (firstOpen && !anyActive && idx === 0)}>
          <summary className={summaryRow}>
            <Icon className={`h-5 w-5 shrink-0 ${tone}`} />
            <span className="truncate">{group.title}</span>
            <ChevronDown className={chevron} />
          </summary>
          <div className="ml-[1.375rem] space-y-0.5 border-l border-gray-200 pl-3">
            {group.items.map((item: NavItem) => (
              <Link key={item.href} href={item.href} onClick={onNavigate} title={item.label} className={itemClass(item.href === activeHref)}>
                <span className="truncate">{item.label}</span>
                <Badge n={badges[item.href] ?? item.badge} />
              </Link>
            ))}
          </div>
        </details>
      );
    });
  };

  if (rail) {
    const railDivisions = divisions.filter((d) => d.key !== "superadmin");
    return (
      <nav className="space-y-1" aria-label="Menu">
        {[home, ...shared, ...settings].map((e) => link(e))}
        {railDivisions.length > 0 && <div className="mx-2 my-2 border-t border-gray-100" />}
        {railDivisions.map((d) =>
          link({ href: d.groups[0]?.items[0]?.href ?? `/dashboard/${d.key}`, label: d.label, icon: d.icon }),
        )}
      </nav>
    );
  }

  const divisionLabel = <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-gray-500">DIVISI</p>;
  return (
    <nav className="space-y-1">
      {[home, ...shared].map((e) => link(e, true))}
      {user.isSuperadmin && (
        <>
          {groupsOf(adminGroups)}
          <details className="group/section" open={settings.some((e) => e.href === activeHref)}>
            <summary className={summaryRow}>
              <Settings className="h-5 w-5 shrink-0" />
              <span className="truncate">Sistem</span>
              <ChevronDown className={chevron} />
            </summary>
            <div className="ml-[1.375rem] space-y-0.5 border-l border-gray-200 pl-3">{settings.map((e) => link(e))}</div>
          </details>
        </>
      )}
      {user.isSuperadmin ? (
        <div className="mt-3 space-y-1 rounded-lg bg-gray-50 p-2">
          {divisionLabel}
          <div className="flex items-center gap-2 pb-1">
            {chosen ? <chosen.icon className={`ml-1 h-5 w-5 shrink-0 ${ICON_TONE[chosen.theme]}`} aria-hidden="true" /> : <span className="ml-1 h-2.5 w-2.5 shrink-0 rounded-full bg-gray-300" aria-hidden="true" />}
            <SelectField aria-label="Lihat sebagai" value={picked} onValueChange={pick} className="h-9 w-full font-semibold text-gray-900" options={pickable.map((d) => ({ value: d.key, label: d.label, icon: <d.icon className={`h-4 w-4 ${ICON_TONE[d.theme]}`} aria-hidden="true" /> }))} />
          </div>
          {chosen && groupsOf(chosen.groups, true, ICON_TONE[chosen.theme])}
        </div>
      ) : (
        divisions.length > 0 && (
          <div className="mt-3 space-y-1 rounded-lg bg-gray-50 p-2">
            {divisionLabel}
            {divisions.map((div) => {
              const Icon = div.icon;
              return (
                <details key={div.key} className="group" open>
                  <summary className={`${row} cursor-pointer list-none text-gray-700 font-medium hover:bg-gray-200/60 [&::-webkit-details-marker]:hidden`}>
                    <Icon className={`h-5 w-5 shrink-0 ${ICON_TONE[div.theme]}`} />
                    <span className="truncate font-medium">{div.label}</span>
                    <ChevronDown className="ml-auto h-4 w-4 shrink-0 text-gray-600 transition-transform group-open:-rotate-180" />
                  </summary>
                  {div.groups.length > 0 && <div className="space-y-0.5 pl-2">{groupsOf(div.groups, true, ICON_TONE[div.theme])}</div>}
                </details>
              );
            })}
          </div>
        )
      )}
      {!user.isSuperadmin && (
        <Suspense fallback={null}>
          <LaporMasalahButton onNavigate={onNavigate} />
        </Suspense>
      )}
    </nav>
  );
}
