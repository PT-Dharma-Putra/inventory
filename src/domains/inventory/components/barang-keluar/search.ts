import { displayDate } from "@/domains/inventory/date";
import type { OutboundRow } from "@/domains/inventory/types";
import { roundQty } from "@/shared/lib/input";

const statusEdit = {
  PENDING: "Menunggu persetujuan",
  REJECTED: "Pengajuan ditolak",
  USED: "Sudah diedit 1 kali",
  APPROVED: "Disetujui untuk pengaju",
};

const jumlahTeks = (qty: number) => `${qty} ${String(qty).replace(".", ",")}`;

export function filterBarangKeluar(rows: OutboundRow[], query: string): OutboundRow[] {
  const keyword = query.trim().toLowerCase().replace(/\s+/g, " ");
  if (!keyword) return rows;
  return rows.filter((trx, index) => {
    const text = [
      index + 1, trx.noTransaksi ?? trx.id, trx.date.slice(0, 10), displayDate(trx.date),
      trx.clientName, trx.spk, trx.itemName, trx.notes,
      jumlahTeks(roundQty(trx.lines.reduce((sum, line) => sum + line.qty, 0))),
      trx.cancelledAt ? "Dibatalkan superadmin" : "",
      trx.editRequest ? `${statusEdit[trx.editRequest.status]} Riwayat Edit` : "",
      ...trx.lines.flatMap((line) => [line.itemName, line.itemCode, line.pic, jumlahTeks(line.qty)]),
    ].join(" ").toLowerCase().replace(/\s+/g, " ");
    return text.includes(keyword);
  });
}
