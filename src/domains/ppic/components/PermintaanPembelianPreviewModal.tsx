"use client";

import Modal from '@/shared/components/Modal';
import { Button } from '@/components/ui/button';
import { LINE_TABLE, LINE_TD, LINE_TH, LINE_THEAD, LINE_WRAP, FORM_ERROR } from '@/shared/components/form-styles';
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
      <p className="mb-4 text-sm text-gray-500">Periksa data di bawah sebelum dikirim.</p>
      <dl className="mb-4 grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-4">
        {[['Nama', header.namaPemohon], ['Jabatan', header.jabatan], ['Bagian', header.bagian], ['Tanggal pengajuan', formatDate(header.tanggalPengajuan)]].map(([k, v]) => (
          <div key={k}><dt className="text-xs text-gray-500">{k}</dt><dd className="font-medium text-gray-900">{v}</dd></div>
        ))}
      </dl>
      <div className={LINE_WRAP}>
        <table className={LINE_TABLE}>
          <thead className={LINE_THEAD}>
            <tr>
              {['No', 'Nama Barang', 'QTY', 'Satuan', ...(isGudang ? ['Kategori'] : []), 'Proyek', 'No. SPK', 'Keterangan'].map((h) => <th key={h} scope="col" className={LINE_TH}>{h}</th>)}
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
        </table>
      </div>
      {error && error.length > 0 && <div role="alert" className={`${FORM_ERROR} mt-4 mb-0`}>{error.map((m) => <p key={m}>{m}</p>)}</div>}
    </Modal>
  );
}
