import Modal from "@/shared/components/Modal";
import { roundQty } from "@/shared/lib/input";
import type { FormBarangKeluar, ModeKeluar } from "../types";
import { formatDate } from "@/shared/lib/format-date";
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { TABLE, TD, TH, THEAD } from '@/shared/components/table-styles';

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
          <Button type="button" onClick={onBack} disabled={saving} variant="outline">
            Kembali Edit
          </Button>
          <Button type="button" onClick={onConfirm} disabled={saving || disabled}>
            {saving ? "Menyimpan..." : cetak ? "Konfirmasi + Cetak" : "Konfirmasi Simpan"}
          </Button>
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
          <table className={TABLE}>
            <thead className={cn(THEAD, 'sticky top-0 z-10')}>
              <tr>
                <th className={TH}>No</th>
                <th className={TH}>Nama Material</th>
                <th className={TH}>Kode</th>
                <th className={TH}>Satuan</th>
                <th className={TH}>Dokubah</th>
                <th className={cn(TH, 'text-right')}>Jumlah</th>
                <th className={cn(TH, 'text-right')}>Stok Sekarang</th>
                {!requestMode && <th className={cn(TH, 'text-right')}>Sisa Setelah Keluar</th>}
              </tr>
            </thead>
            <tbody>
              {form.baris.filter((b) => b.itemId !== null).map((b, i) => {
                const qty = Number(b.qty);
                return (
                  <tr key={b.key}>
                    <td className={cn(TD, 'text-gray-500')}>{i + 1}</td>
                    <td className={cn(TD, 'font-medium text-gray-900')}>{b.name}</td>
                    <td className={cn(TD, 'font-mono text-xs text-gray-600')}>{b.code}</td>
                    <td className={cn(TD, 'text-gray-600')}>{b.unit}</td>
                    <td className={cn(TD, 'text-gray-600')}>{b.dokubah.replace(/\./g, ",") || "-"}</td>
                    <td className={cn(TD, 'text-right font-bold text-gray-800')}>{roundQty(qty)}</td>
                    <td className={cn(TD, 'text-right text-gray-600')}>{b.stock}</td>
                    {!requestMode && <td className={cn(TD, 'text-right font-semibold text-gray-900')}>{roundQty(b.stock - qty)}</td>}
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="bg-gray-50 font-bold text-gray-900">
              <tr>
                <td colSpan={5} className={TD}>Total</td>
                <td className={cn(TD, 'text-right')}>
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
