"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { visibleNav, NAV_DIVISIONS, type NavDivision, type NavGroup, type NavItem, type NavTheme } from "../nav";
import { dashboardPathFor } from "../api";
import type { AuthUser } from "../types";
import { Bell, BriefcaseBusiness, Building2, ChevronDown, Folder, KeyRound, LayoutDashboard, MessageSquareWarning, ScrollText, Users, type LucideIcon } from "lucide-react";
import SelectField from "@/shared/components/SelectField";
import LaporMasalahButton from "./LaporMasalahButton";

const row = "flex h-10 items-center gap-3 rounded-lg px-3 text-[0.9375rem] transition-colors";
const itemClass = (active: boolean) =>
  `${row} ${active ? "bg-primary-tint text-primary font-semibold" : "text-gray-800 font-medium hover:bg-primary/5 hover:text-primary"}`;
const groupLabel = "mt-4 flex h-8 cursor-pointer list-none items-center justify-between px-3 text-xs font-semibold uppercase tracking-wide text-gray-500 [&::-webkit-details-marker]:hidden";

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

// Titik aksen per divisi (kelas penuh supaya Tailwind menemukannya).
const DOT: Record<NavTheme, string> = {
  orange: "bg-orange-500", rose: "bg-rose-500", purple: "bg-purple-500", teal: "bg-teal-500",
  indigo: "bg-indigo-500", emerald: "bg-emerald-500", blue: "bg-blue-500", fuchsia: "bg-fuchsia-500",
};

const MANAJEMEN: NavDivision = { key: "manajemen", label: "Manajemen", icon: BriefcaseBusiness, theme: "fuchsia", anyOf: [], groups: [] };
const pickKey = (userId: number) => `navDivision:${userId}`;

function Badge({ n }: { n?: number }) {
  return n ? <span className="ml-auto shrink-0 rounded-full bg-primary px-1.5 text-[11px] leading-5 text-primary-foreground">{n}</span> : null;
}

export default function SidebarNav({ user, pathname, onNavigate, rail = false }: Props) {
  const divisions = visibleNav(user);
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

  const link = (e: Entry) => {
    const active = e.href === activeHref;
    const Icon = e.icon;
    return (
      <Link key={e.href} href={e.href} onClick={onNavigate} title={e.label} aria-label={rail ? e.label : undefined}
        className={`${itemClass(active)} ${rail ? "justify-center px-0" : ""}`}>
        <Icon className="h-5 w-5 shrink-0" />
        {!rail && <span className="truncate">{e.label}</span>}
      </Link>
    );
  };

  const groupsOf = (groups: NavGroup[], collapsible = false) =>
    groups.map((group) => (
      <details key={group.title} className="group/section" open={!collapsible || group.items.some((i) => i.href === activeHref)}>
        <summary className={groupLabel}>
          <span className="truncate">{group.title}</span>
          <ChevronDown className="h-3 w-3 shrink-0 transition-transform group-open/section:-rotate-180" />
        </summary>
        <div className="space-y-0.5 pb-1">
          {group.items.map((item: NavItem) => (
            <Link key={item.href} href={item.href} onClick={onNavigate} title={item.label} className={itemClass(item.href === activeHref)}>
              <span className="truncate">{item.label}</span>
              <Badge n={item.badge} />
            </Link>
          ))}
        </div>
      </details>
    ));

  if (rail) {
    const railDivisions = divisions.filter((d) => d.key !== "superadmin");
    return (
      <nav className="space-y-1" aria-label="Menu">
        {[home, ...shared, ...settings].map(link)}
        {railDivisions.length > 0 && <div className="mx-2 my-2 border-t border-gray-100" />}
        {railDivisions.map((d) =>
          link({ href: d.groups[0]?.items[0]?.href ?? `/dashboard/${d.key}`, label: d.label, icon: d.icon }),
        )}
      </nav>
    );
  }

  return (
    <nav className="space-y-1">
      {user.isSuperadmin ? (
        <>
          <div className="flex items-center gap-2 pb-2">
            <span className={`ml-1 h-2.5 w-2.5 shrink-0 rounded-full ${chosen ? DOT[chosen.theme] : "bg-gray-300"}`} aria-hidden="true" />
            <SelectField aria-label="Lihat sebagai" value={picked} onValueChange={pick} className="h-8 w-full font-medium" options={pickable.map((d) => ({ value: d.key, label: d.label }))} />
          </div>
          {[home, ...shared].map(link)}
          {chosen && groupsOf(chosen.groups)}
          {groupsOf(adminGroups, true)}
          <details className="group/section" open={settings.some((e) => e.href === activeHref)}>
            <summary className={groupLabel}>
              <span>Sistem</span>
              <ChevronDown className="h-3 w-3 shrink-0 transition-transform group-open/section:-rotate-180" />
            </summary>
            <div className="space-y-0.5 pb-1">{settings.map(link)}</div>
          </details>
        </>
      ) : (
        <>
          {[home, ...shared].map(link)}
          {divisions.map((div) => {
            const Icon = div.icon;
            return (
              <details key={div.key} className="group pt-1" open>
                <summary className={`${row} cursor-pointer list-none text-gray-700 [&::-webkit-details-marker]:hidden`}>
                  <Icon className="h-5 w-5 shrink-0 text-gray-500" />
                  <span className="truncate font-medium">{div.label}</span>
                  <ChevronDown className="ml-auto h-4 w-4 shrink-0 text-gray-400 transition-transform group-open:-rotate-180" />
                </summary>
                {div.groups.length > 0 && <div className="pl-2">{groupsOf(div.groups)}</div>}
              </details>
            );
          })}
          <Suspense fallback={null}>
            <LaporMasalahButton onNavigate={onNavigate} />
          </Suspense>
        </>
      )}
    </nav>
  );
}
