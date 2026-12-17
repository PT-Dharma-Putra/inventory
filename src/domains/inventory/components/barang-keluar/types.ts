import type { OutboundRow, RecipientType } from "@/domains/inventory/types";

// Satu baris barang hasil scan. SPK dan Nama Produk/Proyek diisi sekali di atas untuk seluruh transaksi.
// Baris input manual dibuat kosong (itemId null) sampai materialnya dipilih dari dropdown.
export type BarisForm = {
  key: string;
  manual: boolean;
  itemId: number | null;
  code: string;
  name: string;
  unit: string;
  stock: number;
  qty: string;
  dokubah: string;
};

export type ModeKeluar = "spk" | "stok";

export type FormBarangKeluar = {
  namaPengambil: string;
  client: string;
  stockId: string;
  tanggal: string;
  spk: string;
  namaItem: string;
  // Produk tracking yang dipilih di Nama Item (SPK saja).
  trackingItemId?: number;
  recipientType: RecipientType;
  baris: BarisForm[];
};

export type EditTarget = { trx: OutboundRow; lineIndex: number };
export type EditLineForm = {
  // Indeks baris ini di transaksi asal; tetap walau baris lain dihapus dari form.
  asal: number;
  itemId: string;
  picked?: { name: string; code: string | null; unit?: string };
  qty: string;
};
export type EditForm = { tanggal: string; spk: string; namaItem: string; pengambil: string; trackingItemId?: number; lines: EditLineForm[] };

export type DataCetak = {
  tanggal: string;
  jam?: string;
  client: string;
  spk: string;
  namaItem: string;
  detailItem?: string;
  referenceLabel?: string;
  jumlahProduksi?: string | number;
  unitProduksi?: string;
  baris: {
    name: string;
    code: string | null | undefined;
    unit?: string;
    dokubah?: string | number;
    keterangan?: string;
    qty: number;
    pic: string | null | undefined;
  }[];
};
