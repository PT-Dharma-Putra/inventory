import { pilihanProdukTracking } from "./form-utils";
import { useDetailSpk } from "./useDetailSpk";

// Produk tracking dari SPK untuk pilihan Nama Item, dipakai form tambah dan form edit.
// spk: "" bila tidak ada SPK yang harus dimuat. client: bila diisi, hanya detail SPK milik client itu yang dipakai.
export function useProdukSpk(spk: string, client?: string) {
  const detail = useDetailSpk(spk);
  const produk = detail.data && (client === undefined || detail.data.client === client) ? detail.data.products : [];
  return {
    ...detail,
    produk,
    pilihanProduk: pilihanProdukTracking(produk),
    cariProduk: (value: string) => produk.find((p) => String(p.id) === value),
    produkTerpilih: (trackingItemId: number | undefined) => produk.find((p) => p.id === trackingItemId),
  };
}
