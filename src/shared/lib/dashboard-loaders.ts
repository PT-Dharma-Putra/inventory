import { useEffect, useState } from "react";
import { ApiError } from "@/shared/lib/api-client";
import { getSystemStatus, type SystemStatus } from "@/domains/superadmin/api";
import { fetchAllPages } from "@/shared/lib/fetch-all";
import { getInboundReport, getOutboundReport, getOutboundUsage, getRequestsReport, listItems, listOutboundEditRequests } from "@/domains/inventory/api";
import { loadAllItems } from "@/domains/inventory/components/RealisasiSPK";
import type { ItemListRow } from "@/domains/inventory/types";
import { listApprovals, listDokubahRows } from "@/domains/ppic/api";
import { PURCHASING_STEP } from "@/domains/ppic/data/pembelian";
import type { ApprovalStatus } from "@/domains/ppic/types";
import { listPurchaseOrders } from "@/domains/purchasing/api";
import type { PurchaseOrderStatus } from "@/domains/purchasing/types";

// Data loaders shared by the division dashboards and the Manajemen overview, so a number is fetched one way only.

export { loadAllItems };

export const countItems = () => listItems({ page: 1, pageSize: 1 }).then((d) => d.summary?.totalJenis ?? d.total);

export const countInboundOn = (date: string) => getInboundReport({ startDate: date, endDate: date, page: 1, pageSize: 1 }).then((r) => r.total);
export const countOutboundOn = (date: string) => getOutboundReport({ startDate: date, endDate: date, page: 1, pageSize: 1 }).then((r) => r.total);

export const countRequestsPending = () => getRequestsReport({ status: "PENDING", page: 1, pageSize: 1 }).then((r) => r.total);
export const countOutboundEditPending = () => listOutboundEditRequests({ status: "PENDING", pageSize: 1 }).then((r) => r.total);

export const countPurchaseRequests = (status: ApprovalStatus) => listApprovals({ type: "purchase-request", status, pageSize: 1 }).then((r) => r.total);
export const countApprovedWithoutPo = () => listApprovals({ type: "purchase-request", status: "approved", hasPurchaseOrder: false, pageSize: 1 }).then((r) => r.total);

// Pending purchase requests that already passed PPIC and wait for Purchasing.
export const listSiapPurchasing = () =>
  fetchAllPages((page, pageSize) => listApprovals({ type: "purchase-request", status: "pending", page, pageSize }))
    .then((rows) => rows.filter((a) => a.status === "pending" && a.currentStepOrder === PURCHASING_STEP));

export const countPo = (status: PurchaseOrderStatus) => listPurchaseOrders({ status, page: 1, pageSize: 1 }).then((r) => r.total);

const isoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const poMonthRange = () => {
  const now = new Date();
  return { startDate: isoDate(new Date(now.getFullYear(), now.getMonth(), 1)), endDate: isoDate(now) };
};
export const countPoBulanIni = () => listPurchaseOrders({ pageSize: 1, ...poMonthRange() }).then((r) => r.total);
// Count and grand total of this month's POs (reads every page, so only the overview calls it).
export const loadPoBulanIni = async () => {
  const rows = await fetchAllPages((page, pageSize) => listPurchaseOrders({ page, pageSize, ...poMonthRange() }));
  return { total: rows.length, grandTotal: rows.reduce((s, p) => s + (p.grandTotal ?? 0), 0) };
};

// Realisasi per SPK = qty keluar x harga barang (sama dengan laporan Realisasi SPK), barang diambil sekali untuk nilai stok.
// Pass `items` when the caller already loaded them.
export async function loadKeuangan(preloaded?: ItemListRow[]) {
  const [usage, items] = await Promise.all([getOutboundUsage({}), preloaded ?? loadAllItems()]);
  const harga = new Map(items.map((i) => [i.id, i.price ?? 0]));
  const bySpk = new Map<string, { spk: string; client: string; realisasi: number }>();
  for (const u of usage) {
    const row = bySpk.get(u.spk) ?? { spk: u.spk, client: u.clientName, realisasi: 0 };
    row.realisasi += u.qty * (harga.get(u.itemId) ?? 0);
    bySpk.set(u.spk, row);
  }
  const spk = [...bySpk.values()];
  return {
    jumlahSpk: spk.length,
    totalRealisasi: spk.reduce((s, r) => s + r.realisasi, 0),
    nilaiStok: items.reduce((s, i) => s + (i.stockValue ?? i.stock * (i.price ?? 0)), 0),
    terbesar: spk.sort((a, b) => b.realisasi - a.realisasi).slice(0, 5),
  };
}

// Anggaran (per Dokubah yang disetujui) dibanding realisasi nilai; SPK tanpa Dokubah tidak punya anggaran.
export async function loadAnggaran() {
  const rows = (await fetchAllPages((page, pageSize) => listDokubahRows({ status: "APPROVED", page, pageSize })))
    .map((d) => ({ spk: d.noSpk, client: d.client, anggaran: d.totalAnggaran, realisasi: d.totalRealisasiNilai ?? 0 }));
  const totalAnggaran = rows.reduce((s, r) => s + r.anggaran, 0);
  const totalRealisasi = rows.reduce((s, r) => s + r.realisasi, 0);
  return {
    totalAnggaran,
    totalRealisasi,
    sisa: totalAnggaran - totalRealisasi,
    overbudget: rows.filter((r) => r.realisasi > r.anggaran).length,
    terbesar: [...rows].sort((a, b) => b.realisasi - a.realisasi).slice(0, 5),
  };
}

// Kondisi sistem untuk dashboard superadmin: segar tiap 60 detik dan saat jendela difokus (pola useNavBadges).
// "missing" = BE lama tanpa endpoint (sembunyikan diam-diam); "unreachable" = BE tidak menjawab.
export type SystemState =
  | { kind: "loading" }
  | { kind: "ok"; status: SystemStatus }
  | { kind: "missing" }
  | { kind: "unreachable" };

export function useSystemStatus(): SystemState {
  const [state, setState] = useState<SystemState>({ kind: "loading" });
  useEffect(() => {
    let alive = true;
    const load = () => {
      getSystemStatus().then(
        (status) => alive && setState({ kind: "ok", status }),
        (err) => alive && setState(err instanceof ApiError && err.status === 404 ? { kind: "missing" } : { kind: "unreachable" }),
      );
    };
    load();
    const timer = setInterval(load, 60_000);
    window.addEventListener("focus", load);
    return () => { alive = false; clearInterval(timer); window.removeEventListener("focus", load); };
  }, []);
  return state;
}
