import type { CompanyProfile } from '@/domains/superadmin/types';

export const po_barang_path = '/dashboard/purchasing/transaksi/buat-po-barang';

export const editPoPath = (id: number | string) => `${po_barang_path}/edit-po/${id}`;

export const detailPoPath = (id: number | string) => `${po_barang_path}/detail-po/${id}`;

// Detail permintaan dibuka dari daftar PO Barang; halaman kembali ke daftar itu.
export const lihatPermintaanPoPath = (id: number | string) => `${po_barang_path}/permintaan-pembelian/${id}`;

export const rekap_pembelian_path = '/dashboard/purchasing/laporan/rekap-pembelian';

export const lihatPermintaanPath = (id: number | string) => `${rekap_pembelian_path}/permintaan-pembelian/${id}`;

export const buatPoPath = (id: number | string) => `/dashboard/purchasing/transaksi/buat-po-barang/buat-po/${id}`;

// SPK disalin backend dari baris permintaan yang sudah disetujui, bukan dikirim oleh form PO.
export function purchaseOrderSpk(lines: { noSpk?: string | null }[]): string {
  return [...new Set(lines.map((line) => line.noSpk).filter((value): value is string => Boolean(value)))].join(', ');
}

// "Nama / telepon" dari PIC pemesan; bagian yang kosong dilewati, PIC belum dipilih atau sudah dihapus = ''.
export function picPemesanText(poPic: CompanyProfile['poPic']): string {
  if (!poPic || poPic.inactive) return '';
  return [poPic.fullName, poPic.phone].filter(Boolean).join(' / ');
}
