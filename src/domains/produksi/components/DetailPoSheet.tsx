"use client";

import { TABLE, THEAD, TH, TD_COMPACT, TR } from "@/shared/components/table-styles";
import { QC_STATUS } from "@/domains/inventory/status";
import type { StatusQc } from "@/domains/inventory/types";
import { formatAngka } from "@/domains/ppic/data/dokubah";
import { PO_STATUS_LABEL } from "@/domains/purchasing/components/POBarang";
import type { PurchaseOrder, PurchaseOrderLine } from "@/domains/purchasing/types";
import DetailSheet from "@/shared/components/DetailSheet";
import { formatDate } from "@/shared/lib/format-date";

// Panel detail satu baris PO beserta riwayat penerimaannya. Hanya lihat, tanpa harga.
export default function DetailPoSheet({ po, line, position, onPrev, onNext, onClose }: { po: PurchaseOrder; line: PurchaseOrderLine; position?: { index: number; total: number }; onPrev?: () => void; onNext?: () => void; onClose: () => void }) {
  const info: [string, string][] = [
    ["Nomor PO", po.nomorPo],
    ["Tanggal PO", formatDate(po.tanggalPo)],
    ["Supplier", po.supplierName],
    ["Status", PO_STATUS_LABEL[po.status] ?? po.status],
    ["Kode barang", line.kodeBarang],
    ["Nama barang", line.namaBarang],
    ["Satuan", line.satuan],
    ["No. SPK", line.noSpk || "-"],
    ["Jumlah PO", formatAngka(line.jumlah)],
    ["Diterima", formatAngka(line.qtyReceived ?? 0)],
    ["Sisa", formatAngka(line.sisa ?? line.jumlah)],
  ];
  const receipts = line.receipts ?? [];

  return (
    <DetailSheet open onOpenChange={(open) => { if (!open) onClose(); }} title={line.namaBarang} subtitle={`${po.nomorPo} · ${po.supplierName}`} position={position} onPrev={onPrev} onNext={onNext}>
      <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
        {info.map(([label, value]) => (
          <div key={label}><dt className="text-gray-500">{label}</dt><dd className="font-semibold text-gray-900">{value}</dd></div>
        ))}
      </dl>
      <h3 className="mb-2 mt-6 text-sm font-bold text-gray-900">Riwayat Penerimaan</h3>
      {receipts.length === 0 ? <p className="text-sm text-gray-400">Belum ada penerimaan.</p> : (
        <div className="overflow-x-auto">
          <table className={`${TABLE} whitespace-nowrap`}>
            <thead className={THEAD}>
              <tr>{["Tanggal masuk", "Jumlah", "Status QC", "No. referensi"].map((label) => <th key={label} scope="col" className={TH}>{label}</th>)}</tr>
            </thead>
            <tbody>
              {receipts.map((receipt) => (
                <tr key={receipt.inboundId} className={TR}>
                  <td className={TD_COMPACT}>{formatDate(receipt.date)}</td>
                  <td className={TD_COMPACT}>{formatAngka(receipt.qtyArrived)}</td>
                  <td className={TD_COMPACT}>{QC_STATUS[receipt.statusQc as StatusQc]?.label ?? receipt.statusQc ?? "-"}</td>
                  <td className={TD_COMPACT}>{receipt.referenceNo || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DetailSheet>
  );
}
