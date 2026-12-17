import { NAV_DIVISIONS } from "./nav";

export type Crumb = { label: string; href?: string };

// Menu di luar grup divisi (lihat SidebarNav).
const TOP_LEVEL: Crumb[] = [
  { label: "Notifikasi", href: "/dashboard/notifications" },
  { label: "Daftar Proyek", href: "/dashboard/daftar-proyek" },
  { label: "Laporan Masalah", href: "/dashboard/superadmin/laporan-masalah" },
  { label: "Log Aktivitas", href: "/dashboard/superadmin/log-aktivitas" },
  { label: "Kelola Data User", href: "/dashboard/superadmin/users" },
  { label: "Kelola Role", href: "/dashboard/superadmin/roles" },
  { label: "Profil Perusahaan", href: "/dashboard/superadmin/pengaturan/profil-perusahaan" },
];

const clean = (p: string) => p.replace(/\/+$/, "");
const matches = (path: string, href: string) => path === href || path.startsWith(href + "/");

/**
 * Jejak halaman dari konfigurasi menu sidebar: Divisi › Grup menu › Menu.
 * `trail` = crumb sebelum judul halaman; `label` = nama menu bila path-nya persis menu (judul bawaan),
 * kosong untuk halaman turunan (mis. detail) yang judulnya diberi halaman sendiri.
 */
export function breadcrumbFor(pathname: string): { trail: Crumb[]; label: string | null } {
  const path = clean(pathname);
  let best: { trail: Crumb[]; item: Crumb; len: number } | null = null;
  for (const div of NAV_DIVISIONS) {
    for (const group of div.groups) {
      for (const item of group.items) {
        if (matches(path, item.href) && item.href.length > (best?.len ?? 0)) {
          best = { trail: [{ label: div.label }, { label: group.title }], item: { label: item.label, href: item.href }, len: item.href.length };
        }
      }
    }
  }
  for (const top of TOP_LEVEL) {
    if (matches(path, top.href!) && top.href!.length > (best?.len ?? 0)) best = { trail: [], item: top, len: top.href!.length };
  }
  if (!best) {
    // Dashboard divisi (/dashboard/<divisi>)
    const div = NAV_DIVISIONS.find((d) => path === `/dashboard/${d.key}`);
    return div ? { trail: [{ label: div.label }], label: "Dashboard" } : { trail: [], label: null };
  }
  if (path === best.item.href) return { trail: best.trail, label: best.item.label };
  return { trail: [...best.trail, best.item], label: null };
}
