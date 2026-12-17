"use client";

import { TABLE, THEAD, TH, TD_COMPACT, TR } from "@/shared/components/table-styles";
import { getStockCard } from "@/domains/inventory/api";
import ItemPhoto from "@/domains/inventory/components/ItemPhoto";
import { buildKartu } from "@/domains/inventory/components/KartuStok";
import type { ItemListRow } from "@/domains/inventory/types";
import { formatAngka } from "@/domains/ppic/data/dokubah";
import DetailSheet from "@/shared/components/DetailSheet";
import { useApiData } from "@/shared/lib/use-api-data";
import { formatDate } from "@/shared/lib/format-date";

const TIPE = { MASUK: "Masuk", KELUAR: "Keluar", PENYESUAIAN: "Penyesuaian" };
const HEADERS = ["Tanggal", "Mutasi", "Masuk", "Keluar", "Saldo", "SPK / Proyek"];

// Panel detail barang dan riwayat mutasinya (kartu stok). Hanya lihat, tanpa harga.
export default function DetailBarangSheet({ item, position, onPrev, onNext, onClose }: { item: ItemListRow; position?: { index: number; total: number }; onPrev?: () => void; onNext?: () => void; onClose: () => void }) {
  const { data, loading, error } = useApiData(() => getStockCard(item.id), `produksi-kartu|${item.id}`, "Gagal memuat riwayat mutasi.");
  const rows = data && !loading && !error ? buildKartu(data).rows : [];
  const info: [string, string][] = [
    ["Kode Barang", item.code ?? "-"],
    ["Nama Barang", item.name],
    ["Keterangan", item.detail || "-"],
    ["Kategori", item.category],
    ["Satuan", item.unit],
    ["Stok Saat Ini", formatAngka(item.stock)],
    ["Stok Minimum", item.minimumStock == null ? "-" : formatAngka(item.minimumStock)],
    ["Lokasi", item.locationCode ?? "-"],
  ];

  return (
    <DetailSheet open onOpenChange={(open) => { if (!open) onClose(); }} title={item.name} subtitle={item.code ?? "Belum ada kode"} position={position} onPrev={onPrev} onNext={onNext} width="w-full data-[side=right]:sm:max-w-[720px]">
      <div className="mb-4"><ItemPhoto item={item} /></div>
      <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
        {info.map(([label, value]) => (
          <div key={label}><dt className="text-gray-500">{label}</dt><dd className="font-semibold text-gray-900">{value}</dd></div>
        ))}
      </dl>
      <h3 className="mb-2 mt-6 text-sm font-bold text-gray-900">Riwayat Mutasi</h3>
      {loading && <p role="status" className="text-sm text-gray-400">Memuat riwayat...</p>}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {!loading && !error && rows.length === 0 && <p className="text-sm text-gray-400">Belum ada mutasi.</p>}
      {rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className={`${TABLE} whitespace-nowrap`}>
            <thead className={THEAD}>
              <tr>{HEADERS.map((label) => <th key={label} scope="col" className={TH}>{label}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className={TR}>
                  <td className={TD_COMPACT}>{formatDate(row.date)}</td>
                  <td className={TD_COMPACT}>{TIPE[row.type]}</td>
                  <td className={TD_COMPACT}>{row.qtyIn ? formatAngka(row.qtyIn) : "-"}</td>
                  <td className={TD_COMPACT}>{row.qtyOut ? formatAngka(row.qtyOut) : "-"}</td>
                  <td className={TD_COMPACT}>{formatAngka(row.saldo)}</td>
                  <td className={TD_COMPACT}>{[row.spk, row.project].filter(Boolean).join(" · ") || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DetailSheet>
  );
}
