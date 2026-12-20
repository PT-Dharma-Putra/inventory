"use client";

import Modal from '@/shared/components/Modal';
import { Button } from '@/components/ui/button';
import { LINE_TABLE, LINE_TD, LINE_TH, LINE_THEAD, FORM_ERROR } from '@/shared/components/form-styles';
import { PreviewFields, PreviewSection } from '@/shared/components/PreviewSummary';
import { roundQty } from '@/shared/lib/input';
import { formatDate } from '@/shared/lib/format-date';
import { barisTerisi, type Row } from './PermintaanPembelianBarisTable';

// Ringkasan sebelum permintaan dikirim atau disimpan; simpan hanya terjadi saat dikonfirmasi.
export default function PermintaanPembelianPreviewModal({ header, rows, isGudang, confirmLabel, saving, error, onBack, onConfirm }: {
  header: { bagian: string; namaPemohon: string; jabatan: string; tanggalPengajuan: string };
  rows: Row[];
  isGudang: boolean;
  confirmLabel: string;
  saving: boolean;
  error?: string[];
  onBack: () => void;
  onConfirm: () => void;
}) {
  const filled = rows.filter(barisTerisi);
  const total = roundQty(filled.reduce((n, r) => n + (Number(r.qty) || 0), 0));
  const colsAfterQty = isGudang ? 5 : 4;
  return (
    <Modal
      title="Periksa permintaan pembelian"
      size="xl"
      onClose={() => { if (!saving) onBack(); }}
      footer={
        <>
          <Button type="button" variant="outline" onClick={onBack} disabled={saving}>Kembali edit</Button>
          <Button type="button" onClick={onConfirm} disabled={saving}>{saving ? 'Menyimpan...' : confirmLabel}</Button>
        </>
      }
    >
      <div className="flex flex-col gap-5 lg:h-[60vh] lg:flex-row lg:gap-6">
        <aside className="w-full shrink-0 self-start rounded-lg border border-gray-200 bg-gray-50/60 p-4 lg:max-h-full lg:w-80 lg:self-stretch lg:overflow-y-auto">
          <p className="mb-3 text-sm text-gray-500">Periksa data di bawah sebelum dikirim.</p>
          <PreviewFields columns={1} items={[
            { label: 'Pemohon', value: header.namaPemohon || '-' },
            { label: 'Jabatan', value: header.jabatan || '-' },
            { label: 'Bagian', value: header.bagian || '-' },
            { label: 'Tanggal pengajuan', value: formatDate(header.tanggalPengajuan) || '-' },
          ]} />
          <div className="mt-3 flex items-baseline justify-between border-t border-gray-200 pt-3 text-base font-semibold text-gray-900">
            <span>Total jumlah</span><span className="tabular-nums">{total}</span>
          </div>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <PreviewSection title="Barang" count={filled.length}>
            <div className="max-h-[50vh] overflow-auto rounded-lg border border-gray-200 lg:max-h-[calc(60vh-2.5rem)]">
              <table className={LINE_TABLE}>
                <thead className={LINE_THEAD}>
                  <tr>
                    {['No', 'Nama barang', 'Jumlah', 'Satuan', ...(isGudang ? ['Kategori'] : []), 'Proyek', 'No. SPK', 'Keterangan'].map((h) => <th key={h} scope="col" className={LINE_TH}>{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {filled.map((r, i) => (
                    <tr key={i}>
                      <td className={LINE_TD}>{i + 1}</td>
                      <td className={LINE_TD}>{r.namaBarang}</td>
                      <td className={`${LINE_TD} text-right`}>{r.qty}</td>
                      <td className={LINE_TD}>{r.satuan}</td>
                      {isGudang && <td className={LINE_TD}>{r.kategori || '-'}</td>}
                      <td className={LINE_TD}>{r.proyek}</td>
                      <td className={LINE_TD}>{r.noSpk || '-'}</td>
                      <td className={LINE_TD}>{r.keterangan || '-'}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="sticky bottom-0 z-10 bg-gray-100 font-semibold text-gray-900">
                  <tr>
                    <td colSpan={2} className={LINE_TD}>Total</td>
                    <td className={`${LINE_TD} text-right`}>{total}</td>
                    <td colSpan={colsAfterQty} className={LINE_TD} />
                  </tr>
                </tfoot>
              </table>
            </div>
          </PreviewSection>
        </div>
      </div>
      {error && error.length > 0 && <div role="alert" className={`${FORM_ERROR} mt-4 mb-0`}>{error.map((m) => <p key={m}>{m}</p>)}</div>}
    </Modal>
  );
}
