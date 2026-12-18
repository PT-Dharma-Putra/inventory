import { Factory, PackageCheck, ShieldCheck, ShoppingCart, UserCog, Warehouse, Wallet, type LucideIcon } from "lucide-react";
import type { AuthUser } from "./types";
import { PERMINTAAN_BARANG_ENABLED } from "@/domains/produksi/features";

export interface NavItem {
  href: string;
  label: string;
  // Visible when the user has ANY of these permissions. Omitted = visible to anyone who sees the division.
  anyOf?: string[];
  // Disembunyikan dari menu, tetapi tetap dipakai guard route (mis. fitur yang belum dipakai).
  hidden?: boolean;
  // Jumlah antrean di kanan item (pil kecil); kosong/0 = tidak tampil. Belum diisi sumber data mana pun.
  badge?: number;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export type NavTheme = "orange" | "rose" | "purple" | "teal" | "indigo" | "emerald" | "blue" | "fuchsia";

export interface NavDivision {
  key: string;
  label: string;
  icon: LucideIcon;
  theme: NavTheme;
  // The division shows up for users with ANY of these permissions (superadmin sees all).
  anyOf: string[];
  // Only superadmins see this division, whatever their permissions say.
  superadminOnly?: boolean;
  // Divisi codes (user.domainCode) that get this division. Omitted = no divisi filter.
  domains?: string[];
  groups: NavGroup[];
  // Disembunyikan dari menu, tetapi route-nya tetap dijaga canAccess.
  hidden?: boolean;
}

// Merge resolution: keep the dev route structure and permissions intact, while exposing the newer
// Gudang Barang Jadi section as a companion division so the imel visual design can coexist without
// breaking the original Gudang access rules.
// Links whose pages do not exist yet are left out on purpose (they used to 404):
// ppic: laporan/barang-masuk, barang-keluar, barang-dikembalikan, stok-opname
export const NAV_DIVISIONS: NavDivision[] = [
  {
    // Master data managed from the Super Admin menu; pages live under /dashboard/superadmin.
    key: "superadmin",
    label: "Super Admin",
    icon: ShieldCheck,
    theme: "indigo",
    superadminOnly: true,
    anyOf: [],
    groups: [
      {
        title: "Master data",
        items: [
          { href: "/dashboard/superadmin/master/data-supplier", label: "Data supplier" },
          { href: "/dashboard/superadmin/master/data-lokasi", label: "Data lokasi" },
          { href: "/dashboard/superadmin/master/data-barang", label: "Data barang" },
          { href: "/dashboard/superadmin/master/kategori", label: "Kategori" },
          { href: "/dashboard/superadmin/master/satuan", label: "Satuan" },
        ],
      },
      {
        title: "Persetujuan",
        items: [
          { href: "/dashboard/superadmin/transaksi/pengajuan-edit-barang-keluar", label: "Pengajuan edit" },
          { href: "/dashboard/superadmin/laporan/riwayat-edit-barang-keluar", label: "Riwayat edit" },
        ],
      },
    ],
  },
  {
    key: "gudang",
    label: "Gudang",
    icon: Warehouse,
    theme: "orange",
    domains: ["inventory"],
    // report.view is shared with PPIC reports, so it must not open the Gudang division by itself.
    anyOf: ["inbound.view", "outbound.view", "stock-opname.view", "location.view"],
    groups: [
      {
        title: "Master",
        items: [
          { href: "/dashboard/gudang/master/data-lokasi", label: "Data lokasi", anyOf: ["location.view"] },
          { href: "/dashboard/gudang/master/data-barang", label: "Data barang", anyOf: ["item.view"] },
        ],
      },
      {
        title: "Transaksi",
        items: [
          { href: "/dashboard/gudang/transaksi/barang-masuk", label: "Barang masuk", anyOf: ["inbound.view"] },
          { href: "/dashboard/gudang/transaksi/barang-keluar", label: "Barang keluar", anyOf: ["outbound.view"] },
          { href: "/dashboard/gudang/transaksi/ceklist-dokubah", label: "Checklist dokubah", anyOf: ["checklist-dokubah.view"], hidden: true }, // tersembunyi: halaman jalan, belum dipakai pengguna
          { href: "/dashboard/gudang/transaksi/stock-opname", label: "Stock opname", anyOf: ["stock-opname.view"] },
          { href: "/dashboard/gudang/transaksi/pemutihan-stok", label: "Pemutihan stok", anyOf: ["stock-reconciliation.view"] },
          { href: "/dashboard/gudang/transaksi/permintaan-pembelian", label: "Permintaan pembelian", anyOf: ["purchase-request.create"] },
        ],
      },
      {
        title: "Laporan",
        items: [
          { href: "/dashboard/gudang/laporan/barang-masuk", label: "Laporan barang masuk", anyOf: ["report.view"] },
          { href: "/dashboard/gudang/laporan/barang-keluar", label: "Laporan barang keluar", anyOf: ["report.view"] },
          { href: "/dashboard/gudang/laporan/rekap-permintaan", label: "Permintaan", anyOf: ["report.view"] },
          { href: "/dashboard/gudang/laporan/stock-opname", label: "Stock opname", anyOf: ["report.view"] },
          { href: "/dashboard/gudang/laporan/kartu-stok", label: "Kartu stok", anyOf: ["item.view"] },
          { href: "/dashboard/gudang/laporan/realisasi-dokubah", label: "Realisasi SPK", anyOf: ["dokubah.view"] },
        ],
      },
    ],
  },
  {
    key: "gudang-barang-jadi",
    label: "Gudang Barang Jadi",
    icon: PackageCheck,
    theme: "rose",
    domains: ["gudang-barang-jadi"],
    // Own routes (re-exporting the Gudang screens) so only one division's link lights up in the sidebar.
    // report.view is shared with PPIC reports, so it must not open the Gudang division by itself.
    anyOf: ["inbound.view", "outbound.view", "stock-opname.view", "location.view"],
    hidden: true, // tersembunyi: duplikat Gudang (memakai ulang layar Gudang)
    groups: [
      {
        title: "Master",
        items: [
          { href: "/dashboard/gudang-barang-jadi/master/data-barang", label: "Data barang", anyOf: ["item.view"] },
          { href: "/dashboard/gudang-barang-jadi/master/data-lokasi", label: "Data lokasi", anyOf: ["location.view"] },
        ],
      },
      {
        title: "Transaksi",
        items: [
          { href: "/dashboard/gudang-barang-jadi/transaksi/barang-masuk", label: "Barang masuk", anyOf: ["inbound.view"] },
          { href: "/dashboard/gudang-barang-jadi/transaksi/barang-keluar", label: "Barang keluar", anyOf: ["outbound.view"] },
          { href: "/dashboard/gudang-barang-jadi/transaksi/stock-opname", label: "Stock opname", anyOf: ["stock-opname.view"] },
        ],
      },
      {
        title: "Laporan",
        items: [
          { href: "/dashboard/gudang-barang-jadi/laporan/barang-masuk", label: "Laporan barang masuk", anyOf: ["report.view"] },
          { href: "/dashboard/gudang-barang-jadi/laporan/barang-keluar", label: "Laporan barang keluar", anyOf: ["report.view"] },
          { href: "/dashboard/gudang-barang-jadi/laporan/rekap-permintaan", label: "Permintaan", anyOf: ["report.view"] },
          { href: "/dashboard/gudang-barang-jadi/laporan/stock-opname", label: "Stock opname", anyOf: ["report.view"] },
        ],
      },
    ],
  },
  {
    key: "ppic",
    label: "PPIC",
    icon: UserCog,
    theme: "purple",
    domains: ["ppic"],
    // purchase-request.create alone must not open PPIC: Gudang roles hold it too, for their own Permintaan Pembelian.
    anyOf: ["material-request.create"],
    groups: [
      {
        title: "Master",
        items: [
          { href: "/dashboard/ppic/master/data-barang", label: "Data barang", anyOf: ["item.view"] },
          { href: "/dashboard/ppic/master/penawaran-harga", label: "Penawaran harga", anyOf: ["penawaran-harga.view"], hidden: true }, // tersembunyi: halaman jalan, belum dipakai pengguna
        ],
      },
      {
        title: "Transaksi",
        items: [
          { href: "/dashboard/ppic/transaksi/dokubah", label: "Dokubah", anyOf: ["dokubah.view"], hidden: true }, // tersembunyi: halaman jalan, belum dipakai pengguna
          { href: "/dashboard/ppic/transaksi/stock-opname", label: "Stock opname", anyOf: ["stock-opname.view", "stock-opname.open"] },
          { href: "/dashboard/ppic/transaksi/pemutihan-stok", label: "Pemutihan stok", anyOf: ["stock-reconciliation.view"] },
          { href: "/dashboard/ppic/transaksi/spk-mutasi-internal", label: "SPK internal & mutasi stok", anyOf: ["spk-internal.view"], hidden: true }, // tersembunyi: halaman jalan, belum dipakai pengguna
          { href: "/dashboard/ppic/transaksi/permintaan-pembelian", label: "Permintaan pembelian", anyOf: ["purchase-request.approve", "purchase-request.create"] },
          { href: "/dashboard/ppic/transaksi/pengajuan-edit-barang-keluar", label: "Pengajuan edit barang keluar", anyOf: ["material-request.create"] },
        ],
      },
      {
        title: "Laporan",
        items: [
          { href: "/dashboard/ppic/laporan/rekap-dokubah", label: "Dokubah", anyOf: ["dokubah.view"], hidden: true }, // tersembunyi: halaman jalan, belum dipakai pengguna
          { href: "/dashboard/ppic/laporan/rekap-mutasi", label: "Mutasi barang", anyOf: ["report.view"], hidden: true }, // tersembunyi: halaman jalan, belum dipakai pengguna
          { href: "/dashboard/ppic/laporan/rekap-stock", label: "Stock opname & mutasi stok", anyOf: ["report.view"], hidden: true }, // tersembunyi: halaman jalan, belum dipakai pengguna
          { href: "/dashboard/ppic/laporan/rekap-pembelian", label: "Pembelian", anyOf: ["purchase-request.create", "purchase-request.approve"] },
          { href: "/dashboard/ppic/laporan/PO-barang", label: "PO barang", anyOf: ["purchase-order.view"] },
          { href: "/dashboard/ppic/laporan/realisasi-spk", label: "Realisasi SPK", anyOf: ["report.view"] },
        ],
      },
    ],
  },
  {
    key: "purchasing",
    label: "Purchasing",
    icon: ShoppingCart,
    theme: "teal",
    domains: ["purchasing"],
    anyOf: ["item.set-price", "supplier.create", "supplier.update"],
    groups: [
      {
        title: "Master",
        items: [
          { href: "/dashboard/purchasing/master/data-supplier", label: "Data supplier", anyOf: ["supplier.view"] },
          { href: "/dashboard/purchasing/master/data-barang", label: "Data barang", anyOf: ["item.view"] },
        ],
      },
      {
        // Placeholder pages for now; items without a dedicated permission use the division's own set.
        title: "Transaksi",
        items: [
          { href: "/dashboard/purchasing/laporan/rekap-pembelian", label: "Permintaan pembelian", anyOf: ["purchase-request.approve"] },
          { href: "/dashboard/purchasing/transaksi/buat-po-barang", label: "PO barang", anyOf: ["purchase-order.view", "purchase-order.create"] },
          { href: "/dashboard/purchasing/transaksi/penawaran-harga", label: "Penawaran harga / SPH", anyOf: ["penawaran-harga.view"], hidden: true }, // tersembunyi: halaman jalan, belum dipakai pengguna
        ],
      },
      {
        title: "Laporan",
        items: [
          { href: "/dashboard/purchasing/laporan/barang-masuk", label: "Laporan barang masuk", anyOf: ["report.view"] },
          { href: "/dashboard/purchasing/laporan/barang-keluar", label: "Laporan barang keluar", anyOf: ["report.view"] },
          { href: "/dashboard/purchasing/laporan/realisasi-spk", label: "Realisasi SPK", anyOf: ["report.view"] },
        ],
      },
    ],
  },
  {
    key: "keuangan",
    label: "Keuangan",
    icon: Wallet,
    theme: "emerald",
    domains: ["keuangan"],
    anyOf: ["report.view"],
    groups: [{
      title: "Laporan",
      items: [
        { href: "/dashboard/keuangan/laporan/data-barang", label: "Data barang", anyOf: ["report.view"] },
        { href: "/dashboard/keuangan/laporan/realisasi-spk", label: "Realisasi SPK", anyOf: ["report.view"] },
        { href: "/dashboard/keuangan/laporan/rekap-permintaan", label: "Permintaan", anyOf: ["report.view"], hidden: true }, // tersembunyi: halaman jalan, belum dipakai pengguna
      ],
    }],
  },
  {
    key: "produksi",
    label: "Produksi",
    icon: Factory,
    theme: "blue",
    domains: ["produksi"],
    anyOf: ["item.view", "purchase-order.view", "material-request.view", "material-request.create"],
    groups: [
      {
        title: "Master",
        items: [
          { href: "/dashboard/produksi/master/data-barang", label: "Data barang", anyOf: ["item.view"] },
        ],
      },
      {
        title: "Transaksi",
        items: [
          { href: "/dashboard/produksi/transaksi/permintaan-barang", label: "Permintaan barang", anyOf: ["material-request.view", "material-request.create"], hidden: !PERMINTAAN_BARANG_ENABLED }, // tersembunyi: flag PERMINTAAN_BARANG_ENABLED
        ],
      },
      {
        title: "Laporan",
        items: [
          { href: "/dashboard/produksi/laporan/PO-barang", label: "PO barang", anyOf: ["purchase-order.view"] },
        ],
      },
    ],
  },
];

const can = (user: AuthUser, anyOf?: string[]) =>
  user.isSuperadmin || !anyOf || anyOf.some((p) => user.permissions.includes(p));

// A user with a divisi only gets that divisi's divisions; without one, permissions decide alone.
const inDomain = (user: AuthUser, division: NavDivision) =>
  !user.domainCode || !division.domains || division.domains.includes(user.domainCode);

const canSeeDivision = (user: AuthUser, division: NavDivision) =>
  user.isSuperadmin || (!division.superadminOnly && inDomain(user, division) && (can(user, division.anyOf) || (division.key === "ppic" && user.domainCode === "ppic" && user.permissions.includes("purchase-request.approve"))));

// Divisions and items the user may see, with empty groups and divisions dropped.
// `hidden` entries stay out of the menu but remain in NAV_DIVISIONS for the route guard.
export function visibleNav(user: AuthUser): NavDivision[] {
  return NAV_DIVISIONS.filter((d) => !d.hidden && canSeeDivision(user, d))
    .map((d) => ({
      ...d,
      groups: d.groups
        .map((g) => ({ ...g, items: g.items.filter((i) => !i.hidden && can(user, i.anyOf)) }))
        .filter((g) => g.items.length > 0),
    }))
    .filter((d) => d.groups.length > 0);
}

// Whether a dashboard may show a link/card to `href` (query ignored): false when the sidebar would not list it,
// i.e. hidden division or item, a superadmin-only division for others, or a missing permission.
// Domain (divisi) is not checked, so the cross-division Manajemen overview can still list every division.
// No user (screen rendered outside the layout) counts as allowed, like `useCan`.
export function isNavVisible(href: string, user: AuthUser | null): boolean {
  const path = href.split("?")[0].replace(/\/+$/, "");
  const division = NAV_DIVISIONS.find((d) => path === `/dashboard/${d.key}` || path.startsWith(`/dashboard/${d.key}/`));
  if (!division) return true;
  if (division.hidden) return false;
  if (!user || user.isSuperadmin) return !division.groups.flatMap((g) => g.items).some((i) => i.hidden && (path === i.href || path.startsWith(`${i.href}/`)));
  if (division.superadminOnly || !can(user, division.anyOf)) return false;
  const item = division.groups.flatMap((g) => g.items).find((i) => path === i.href || path.startsWith(`${i.href}/`));
  return !item || (!item.hidden && can(user, item.anyOf));
}

// Route guard for /dashboard/*: false means "show the access-denied page".
// Paths that are not part of any division fall through so Next.js can answer 404.
export function canAccess(user: AuthUser, pathname: string): boolean {
  if (user.isSuperadmin) return true;
  const normalized = pathname.replace(/\/+$/, "") || "/";
  const path = normalized === "/dashboard/gudang/laporan/realisasi-spk"
    ? "/dashboard/gudang/laporan/realisasi-dokubah"
    : normalized;
  if (path === "/dashboard") return true;
  if (path === MANAJEMEN_PATH || path.startsWith(`${MANAJEMEN_PATH}/`)) return user.domainCode === "manajemen";
  if (path === "/dashboard/superadmin" || path.startsWith("/dashboard/superadmin/")) return false;

  const division = NAV_DIVISIONS.find((d) => path === `/dashboard/${d.key}` || path.startsWith(`/dashboard/${d.key}/`));
  if (!division) return true;
  if (!canSeeDivision(user, division)) return false;

  const item = division.groups
    .flatMap((g) => g.items)
    .find((i) => path === i.href || path.startsWith(`${i.href}/`));
  return item ? can(user, item.anyOf) : division.key !== "produksi" || path === "/dashboard/produksi";
}

// Dashboard lintas divisi (superadmin, dan pengguna divisi "manajemen" di sidebar).
export const MANAJEMEN_PATH = "/dashboard/manajemen";
export const divisionKey = (userId: number) => `navDivision:${userId}`;

// Divisi terakhir yang dibuka disimpan per pengguna (kunci yang sama dengan pemilih divisi di sidebar).
export function rememberDivision(user: AuthUser, pathname: string) {
  const key = pathname.split("/")[2];
  if (!key || key === "superadmin" || !(key === "manajemen" || NAV_DIVISIONS.some((d) => d.key === key))) return;
  try { localStorage.setItem(divisionKey(user.id), key); } catch { /* no storage: the choice just won't persist */ }
}

// Where a user lands after login and at /dashboard: superadmin (the system owner) always on its own
// dashboard; others on the last division opened if still allowed, else the first visible one.
// "/dashboard" itself means no access.
export const SUPERADMIN_PATH = "/dashboard/superadmin";
export function landingPath(user: AuthUser): string {
  if (user.isSuperadmin) return SUPERADMIN_PATH;
  let stored: string | null = null;
  try { stored = typeof localStorage === "undefined" ? null : localStorage.getItem(divisionKey(user.id)); } catch { /* ignore */ }
  const keys = visibleNav(user).map((d) => d.key).filter((k) => k !== "superadmin");
  if (stored && keys.includes(stored)) return `/dashboard/${stored}`;
  return keys[0] ? `/dashboard/${keys[0]}` : "/dashboard";
}
