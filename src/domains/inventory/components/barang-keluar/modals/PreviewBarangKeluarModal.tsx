import Modal from "@/shared/components/Modal";
import { roundQty } from "@/shared/lib/input";
import { orangeButtonClass } from "../styles";
import type { FormBarangKeluar, ModeKeluar } from "../types";
import { formatDate } from "@/shared/lib/format-date";

export default function PreviewBarangKeluarModal({
  form,
  detailItem = "",
  mode,
  saving,
  disabled,
  cetak,
  error,
  onBack,
  onConfirm,
  requestMode = false,
}: {
  form: FormBarangKeluar;
  // Detail produk dari tracking; tidak ada di form karena diambil dari produk yang dipilih.
  detailItem?: string;
  mode: ModeKeluar;
  saving: boolean;
  disabled: boolean;
  cetak: boolean;
  error: string;
  onBack: () => void;
  onConfirm: () => void;
  requestMode?: boolean;
}) {
  const stok = mode === "stok";
  return (
    <Modal
      title={`Preview ${requestMode ? "Permintaan Barang" : "Barang Keluar"}`}
      size="lg"
      onClose={() => { if (!saving) onBack(); }}
      footer={
        <>
          <button type="button" onClick={onBack} disabled={saving}
            className="px-5 py-2.5 text-gray-600 bg-gray-100 hover:bg-gray-200 font-semibold rounded-xl transition-colors text-sm disabled:opacity-50">
            Kembali Edit
          </button>
          <button type="button" onClick={onConfirm} disabled={saving || disabled} className={orangeButtonClass}>
            {saving ? "Menyimpan..." : cetak ? "Konfirmasi + Cetak" : "Konfirmasi Simpan"}
          </button>
        </>
      }
    >
        <p className="text-sm text-gray-500 mb-6">{requestMode ? "Periksa permintaan sebelum disimpan. Pengajuan tidak mengurangi stok gudang." : "Periksa data di bawah sebelum disimpan. Stok berkurang setelah dikonfirmasi."}</p>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 mb-6 text-sm">
          {([
            ["Tanggal", formatDate(form.tanggal)],
            ["Nama Pengambil", form.namaPengambil],
            ["Client", stok ? "Internal" : form.client],
            [stok ? "ID Stok / Internal" : "No. SPK", stok ? form.stockId : form.spk],
            ["Nama Item/Projek", form.namaItem],
            ["Tujuan", stok ? "Stok / Internal" : "Tukang / Produksi"],
          ] as const).map(([k, v]) => (
            <div key={k} className="flex flex-col">
              <dt className="text-gray-500">{k}</dt>
              <dd className="font-semibold text-gray-900">{v || "-"}</dd>
            </div>
          ))}
        </dl>

        {!requestMode && !stok && detailItem && (
          <dl className="mb-6 text-sm">
            <dt className="text-gray-500">Detail Item</dt>
            <dd className="font-semibold text-gray-900 whitespace-pre-wrap break-words">{detailItem}</dd>
          </dl>
        )}

        <div className="max-h-[50vh] overflow-auto border border-gray-200 rounded-lg">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 z-10 bg-gray-50 text-gray-600 font-semibold">
              <tr>
                <th className="px-4 py-2.5">No</th>
                <th className="px-4 py-2.5">Nama Material</th>
                <th className="px-4 py-2.5">Kode</th>
                <th className="px-4 py-2.5">Satuan</th>
                <th className="px-4 py-2.5">Dokubah</th>
                <th className="px-4 py-2.5 text-right">Jumlah</th>
                <th className="px-4 py-2.5 text-right">Stok Sekarang</th>
                {!requestMode && <th className="px-4 py-2.5 text-right">Sisa Setelah Keluar</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {form.baris.filter((b) => b.itemId !== null).map((b, i) => {
                const qty = Number(b.qty);
                return (
                  <tr key={b.key}>
                    <td className="px-4 py-2.5 text-gray-500">{i + 1}</td>
                    <td className="px-4 py-2.5 font-medium text-gray-900">{b.name}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-gray-600">{b.code}</td>
                    <td className="px-4 py-2.5 text-gray-600">{b.unit}</td>
                    <td className="px-4 py-2.5 text-gray-600">{b.dokubah.replace(/\./g, ",") || "-"}</td>
                    <td className="px-4 py-2.5 text-right font-bold text-gray-800">{roundQty(qty)}</td>
                    <td className="px-4 py-2.5 text-right text-gray-600">{b.stock}</td>
                    {!requestMode && <td className="px-4 py-2.5 text-right font-semibold text-gray-900">{roundQty(b.stock - qty)}</td>}
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="bg-gray-50 font-bold text-gray-900">
              <tr>
                <td colSpan={5} className="px-4 py-2.5">Total</td>
                <td className="px-4 py-2.5 text-right">
                  {roundQty(form.baris.reduce((n, b) => n + (b.itemId !== null ? Number(b.qty) || 0 : 0), 0))}
                </td>
                <td colSpan={requestMode ? 1 : 2} />
              </tr>
            </tfoot>
          </table>
        </div>

        {error && <p role="alert" className="mt-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg">{error}</p>}

    </Modal>
  );
}
