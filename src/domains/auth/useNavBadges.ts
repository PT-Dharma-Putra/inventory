"use client";

import { useEffect, useState } from "react";
import { getRequestsReport, listOutboundEditRequests } from "@/domains/inventory/api";
import { listApprovals } from "@/domains/ppic/api";
import { PURCHASING_STEP } from "@/domains/ppic/data/pembelian";
import { visibleNav } from "./nav";
import type { AuthUser } from "./types";

type Spec = { href: string; permission: string; count: () => Promise<number> };

// Antrean yang diberi pil angka di sidebar; sumbernya sama dengan kartu dashboard.
const SPECS: Spec[] = [
  { href: "/dashboard/gudang/laporan/rekap-permintaan", permission: "report.view",
    count: () => getRequestsReport({ status: "PENDING", page: 1, pageSize: 1 }).then((r) => r.total) },
  { href: "/dashboard/ppic/transaksi/permintaan-pembelian", permission: "purchase-request.create",
    count: () => listApprovals({ type: "purchase-request", status: "revision_requested", pageSize: 1 }).then((r) => r.total) },
  { href: "/dashboard/purchasing/laporan/rekap-pembelian", permission: "purchase-order.create",
    count: async () => {
      const [siap, belumPo] = await Promise.all([
        listApprovals({ type: "purchase-request", status: "pending", pageSize: 1000 }),
        listApprovals({ type: "purchase-request", status: "approved", hasPurchaseOrder: false, pageSize: 1 }),
      ]);
      return siap.rows.filter((a) => a.currentStepOrder === PURCHASING_STEP).length + belumPo.total;
    } },
  { href: "/dashboard/superadmin/transaksi/pengajuan-edit-barang-keluar", permission: "outbound.view",
    count: () => listOutboundEditRequests({ page: 1, pageSize: 1, status: "PENDING" }).then((r) => r.total) },
];

// Jumlah antrean per href menu untuk pengguna ini. Hanya menu yang tampil dan izin yang dimiliki yang diambil;
// segar tiap 60 detik dan saat jendela difokus. Gagal diam-diam (badge tidak tampil).
export function useNavBadges(user: AuthUser): Record<string, number> {
  const [counts, setCounts] = useState<Record<string, number>>({});
  const hrefs = new Set(visibleNav(user).flatMap((d) => d.groups.flatMap((g) => g.items.map((i) => i.href))));
  const active = SPECS.filter((s) => hrefs.has(s.href) && (user.isSuperadmin || user.permissions.includes(s.permission)));
  const key = active.map((s) => s.href).join("|");

  useEffect(() => {
    const specs = SPECS.filter((s) => key.split("|").includes(s.href));
    if (!specs.length) return;
    let alive = true;
    const load = () => specs.forEach((s) => {
      Promise.resolve().then(s.count).then((n) => alive && setCounts((c) => ({ ...c, [s.href]: n }))).catch(() => {});
    });
    load();
    const timer = setInterval(load, 60_000);
    window.addEventListener("focus", load);
    return () => { alive = false; clearInterval(timer); window.removeEventListener("focus", load); };
  }, [key]);

  return counts;
}
