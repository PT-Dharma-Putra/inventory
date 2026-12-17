import Modal from "@/shared/components/Modal";
import { roundQty } from "@/shared/lib/input";
import type { FormBarangKeluar, ModeKeluar } from "../types";
import { formatDate } from "@/shared/lib/format-date";
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { PreviewFields } from "@/shared/components/PreviewSummary";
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
  const total = roundQty(form.baris.reduce((n, b) => n + (b.itemId !== null ? Number(b.qty) || 0 : 0), 0));
  const baris = form.baris.filter((b) => b.itemId !== null);
  return (
    <Modal
      title={`Preview ${requestMode ? "Permintaan Barang" : "Barang Keluar"}`}
      size="xl"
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
        <div className="flex flex-col gap-5 lg:h-[60vh] lg:flex-row lg:gap-6">
          <aside className="w-full shrink-0 self-start rounded-lg border border-gray-200 bg-gray-50/60 p-4 lg:max-h-full lg:w-80 lg:self-stretch lg:overflow-y-auto">
        <p className="text-sm text-gray-500 mb-3">{requestMode ? "Periksa permintaan sebelum disimpan. Pengajuan tidak mengurangi stok gudang." : "Periksa data di bawah sebelum disimpan. Stok berkurang setelah dikonfirmasi."}</p>
            <PreviewFields columns={1} items={[
              { label: "Tanggal", value: formatDate(form.tanggal) || "-" },
              { label: "Nama Pengambil", value: form.namaPengambil || "-" },
              { label: "Client", value: (stok ? "Internal" : form.client) || "-" },
              { label: stok ? "ID Stok / Internal" : "No. SPK", value: (stok ? form.stockId : form.spk) || "-" },
              { label: "Nama Item/Projek", value: form.namaItem || "-" },
              { label: "Tujuan", value: stok ? "Stok / Internal" : "Tukang / Produksi" },
              ...(!requestMode && !stok && detailItem ? [{ label: "Detail Item", value: detailItem, full: true }] : []),
            ]} />
            <div className="mt-3 flex items-baseline justify-between border-t border-gray-200 pt-3 text-base font-semibold text-gray-900">
              <span>Total jumlah</span><span className="tabular-nums">{total}</span>
            </div>
          </aside>
          <div className="flex min-w-0 flex-1 flex-col">
            <h3 className="mb-2 text-sm font-semibold text-gray-900">Barang <span className="font-normal text-gray-500">({baris.length})</span></h3>
        <div className="max-h-[50vh] overflow-auto rounded-lg border border-gray-200 lg:max-h-none lg:min-h-0 lg:flex-1">
          <table className={TABLE}>
            <thead className={cn(THEAD, 'sticky top-0 z-10 bg-gray-50')}>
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
            <tbody className="divide-y divide-gray-100">
              {baris.map((b, i) => {
                const qty = Number(b.qty);
                return (
                  <tr key={b.key}>
                    <td className={cn(TD, 'text-gray-500')}>{i + 1}</td>
                    <td className={cn(TD, 'font-medium text-gray-900')}>{b.name}</td>
                    <td className={cn(TD, 'font-mono text-xs text-gray-600')}>{b.code}</td>
                    <td className={cn(TD, 'text-gray-600')}>{b.unit}</td>
                    <td className={cn(TD, 'text-gray-600')}>{b.dokubah.replace(/\./g, ",") || "-"}</td>
                    <td className={cn(TD, 'text-right tabular-nums font-semibold text-gray-800')}>{roundQty(qty)}</td>
                    <td className={cn(TD, 'text-right tabular-nums text-gray-600')}>{b.stock}</td>
                    {!requestMode && <td className={cn(TD, 'text-right tabular-nums font-semibold text-gray-900')}>{roundQty(b.stock - qty)}</td>}
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="sticky bottom-0 z-10 border-t border-gray-200 bg-gray-50 font-semibold text-gray-900">
              <tr>
                <td colSpan={5} className={TD}>Total</td>
                <td className={cn(TD, 'text-right tabular-nums')}>{total}</td>
                <td colSpan={requestMode ? 1 : 2} />
              </tr>
            </tfoot>
          </table>
        </div>
          </div>
        </div>

        {error && <p role="alert" className="mt-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg">{error}</p>}

    </Modal>
  );
}
