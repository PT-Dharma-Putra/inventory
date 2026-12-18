"use client";

import { Button } from '@/components/ui/button';
import { confirmAction } from '@/shared/components/ConfirmHost';
import React, { useState } from 'react';
import { useDirty, useUnsavedChanges } from '@/shared/hooks/useUnsavedChanges';
import { useCan } from '@/domains/auth/user-context';
import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';
import { ArrowLeft, Plus } from 'lucide-react';
import { formatAngka } from '@/domains/ppic/data/dokubah';
import { getPenawaran, publishPenawaran, updatePenawaran } from '@/domains/ppic/api';
import {
  barisBahanKosong,
  detailKeForm,
  formKePayload,
  KATEGORI_BAHAN,
  penawaranBasePath,
  STATUS_UI,
  type BarisBahan,
  type EstimasiPenawaran,
} from '@/domains/ppic/data/penawaran-harga';
import type { PenawaranDetail } from '@/domains/ppic/types';
import { ApiError } from '@/shared/lib/api-client';
import { INTEGER_INPUT, decimalOnly, digitsOnly } from '@/shared/lib/input';
import DatePicker from '@/shared/components/DatePicker';
import { FIELD_GRID, FORM_ERROR, FORM_FOOTER, INPUT, LABEL, LINE_INPUT, LINE_TABLE, LINE_TD, LINE_TH, LINE_THEAD, LINE_WRAP } from '@/shared/components/form-styles';
import { useApiData } from '@/shared/lib/use-api-data';
import PageTitle from '@/shared/components/PageTitle';

type FieldInfo = Exclude<keyof EstimasiPenawaran, 'bahan'>;

// Input kosong atau bukan angka dihitung 0
const toNumber = (value: string) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

export default function EstimasiPenawaranBiayaPPIC() {
  const { id } = useParams<{ id: string }>();
  const { data: detail, loading, error } = useApiData(() => getPenawaran(id), id, 'Gagal memuat penawaran harga.');

  if (loading || error || !detail) {
    return (
      <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
        <PageHeader />
        <div className={`bg-white px-6 py-10 text-center italic ${error ? 'text-red-600' : 'text-gray-400'}`}>
          {error || (loading ? 'Memuat data...' : 'Penawaran harga tidak ditemukan.')}
        </div>
      </div>
    );
  }

  // The form is built once the detail is loaded, so its initial state comes from the saved data.
  return <FormEstimasi detail={detail} />;
}

function PageHeader() {
  return (
    <div className="flex items-center gap-3 mb-6">
      <Link href={penawaranBasePath(usePathname())} aria-label="Kembali ke Estimasi Penawaran Harga" className="text-gray-800 hover:opacity-70 transition-opacity">
        <ArrowLeft className="w-5 h-5" strokeWidth={2.5} />
      </Link>
      <PageTitle title="Estimasi penawaran harga" />
    </div>
  );
}

const hitungTotal = (row: BarisBahan) => Math.round(toNumber(row.jumlahOrder) * toNumber(row.hargaSatuan));

function FormEstimasi({ detail }: { detail: PenawaranDetail }) {
  const [saved, setSaved] = useState(detail);
  const [form, setForm] = useState<EstimasiPenawaran>(() => detailKeForm(detail));
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const { dirty, markSaved } = useDirty(form);
  useUnsavedChanges(dirty);
  const canUpdate = useCan('penawaran-harga.update');
  // Publish saves first (PUT), so it needs the update permission as well
  const canPublish = useCan('penawaran-harga.publish') && canUpdate;
  const published = saved.status === 'PUBLISH';
  const locked = published || !canUpdate;

  const subtotal = (rows: BarisBahan[]) => rows.reduce((sum, row) => sum + hitungTotal(row), 0);
  const grandTotal = form.bahan.reduce((sum, rows) => sum + subtotal(rows), 0);

  const setInfo = (field: FieldInfo) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };
  const setTanggal = (field: FieldInfo) => (value: string) => setForm((prev) => ({ ...prev, [field]: value }));
  const teks = (id: string, label: string, field: FieldInfo, placeholder: string) => (
    <div>
      <label htmlFor={id} className={LABEL}>{label}</label>
      <input id={id} type="text" maxLength={191} value={form[field] as string} onChange={setInfo(field)} placeholder={placeholder} className={INPUT} />
    </div>
  );
  const tanggal = (id: string, label: string, field: FieldInfo, min?: string) => (
    <div>
      <label htmlFor={id} className={LABEL}>{label}</label>
      <DatePicker id={id} aria-label={label} value={form[field] as string} min={min} onChange={setTanggal(field)} className="h-10 w-full" />
    </div>
  );

  const updateBaris = (kategori: number, baris: number, field: keyof BarisBahan, value: string) => {
    setForm((prev) => ({
      ...prev,
      bahan: prev.bahan.map((rows, k) => (k === kategori ? rows.map((row, b) => (b === baris ? { ...row, [field]: value } : row)) : rows)),
    }));
  };

  const tambahBaris = (kategori: number) => {
    setForm((prev) => ({
      ...prev,
      bahan: prev.bahan.map((rows, k) => (k === kategori ? [...rows, barisBahanKosong()] : rows)),
    }));
  };

  // Validates and saves; returns the saved detail, or null when something is wrong.
  const simpan = async () => {
    if (form.namaClient.trim() === '' || form.namaProyek.trim() === '') {
      setFormError('Nama client dan nama projek wajib diisi.');
      return null;
    }
    if (form.tglMulaiProduksi && form.tglSelesaiProduksi && form.tglSelesaiProduksi < form.tglMulaiProduksi) {
      setFormError('Tgl Selesai Produksi tidak boleh lebih awal dari Tgl Mulai Produksi.');
      return null;
    }
    if (form.bahan.some((rows) => rows.some((b) => Object.values(b).some((v) => v.trim() !== '') && b.namaBahan.trim() === ''))) {
      setFormError('Nama bahan wajib diisi untuk setiap baris yang dipakai.');
      return null;
    }
    const result = await updatePenawaran(saved.id, formKePayload(form));
    setSaved(result);
    markSaved();
    return result;
  };

  const jalankan = async (aksi: () => Promise<boolean | void>, pesan: string) => {
    setBusy(true);
    setFormError('');
    setNotice('');
    try {
      if ((await aksi()) === false) return;
      setNotice(pesan);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Gagal memproses penawaran harga.');
    } finally {
      setBusy(false);
    }
  };

  const handleSimpan = (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    // simpan() returns null when validation fails; `false` tells jalankan to skip the success notice.
    void jalankan(async () => (await simpan()) !== null, 'Penawaran harga tersimpan.');
  };

  const handlePublish = async () => {
    if (!(await confirmAction({ title: 'Publish akan mengunci penawaran ini dan tidak bisa diubah lagi. Lanjutkan?', confirmLabel: 'Publish' }))) return;
    void jalankan(async () => {
      if (!(await simpan())) return false;
      setSaved(await publishPenawaran(saved.id));
    }, 'Penawaran harga dipublish dan dikunci.');
  };

  type Jenis = 'teks' | 'desimal' | 'bulat';
  const cellInput = (kategori: number, baris: number, field: keyof BarisBahan, label: string, jenis: Jenis = 'teks') => {
    const batas = { namaBahan: 191, satuan: 50, keterangan: 500 }[field as 'namaBahan' | 'satuan' | 'keterangan'];
    return (
      <input
        {...(jenis === 'bulat' ? INTEGER_INPUT : jenis === 'desimal' ? { type: 'text', inputMode: 'decimal', autoComplete: 'off' } : { type: 'text' })}
        maxLength={jenis === 'bulat' ? 9 : jenis === 'desimal' ? 13 : batas}
        value={form.bahan[kategori][baris][field]}
        onChange={(e) => updateBaris(kategori, baris, field, jenis === 'bulat' ? digitsOnly(e.target.value) : jenis === 'desimal' ? decimalOnly(e.target.value) : e.target.value)}
        aria-label={`${label} ${KATEGORI_BAHAN[kategori]} baris ${baris + 1}`}
        className={`${LINE_INPUT} ${jenis === 'teks' ? '' : 'text-right'}`}
      />
    );
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
      <PageHeader />

      <form onSubmit={handleSimpan} noValidate className="bg-white">
        <fieldset disabled={locked || busy} className="min-w-0 border-0 p-0 m-0">
        <p className="mb-4 text-sm text-gray-600">
          No Order {saved.noOrder} · <span className="font-semibold">{STATUS_UI[saved.status]}</span>
          {published && ' · sudah dipublish, tidak bisa diubah'}
          {!published && !canUpdate && ' · Anda tidak punya izin untuk mengubah penawaran ini'}
        </p>

        {/* Info pekerjaan */}
        <div className={FIELD_GRID}>
          {teks('estimasi-client', 'Nama Client', 'namaClient', 'Isi nama client')}
          {teks('estimasi-proyek', 'Nama Projek', 'namaProyek', 'Isi nama projek')}
          {tanggal('estimasi-tanggal', 'Tanggal', 'tanggal')}
          {teks('estimasi-pekerjaan', 'Pekerjaan', 'pekerjaan', 'Isi pekerjaan')}
          {teks('estimasi-ruangan', 'Ruangan/Lantai', 'ruangan', 'Isi ruangan / lantai')}
          {teks('estimasi-ukuran', 'Ukuran', 'ukuran', 'Isi ukuran')}
          <div>
            <label htmlFor="estimasi-jumlah" className={LABEL}>Jumlah</label>
            <input id="estimasi-jumlah" {...INTEGER_INPUT} maxLength={9} value={form.jumlah} onChange={(e) => setForm((prev) => ({ ...prev, jumlah: digitsOnly(e.target.value) }))} placeholder="Isi jumlah" className={INPUT} />
          </div>
          {tanggal('estimasi-mulai', 'Tgl Mulai Produksi', 'tglMulaiProduksi')}
          {tanggal('estimasi-selesai', 'Tgl Selesai Produksi', 'tglSelesaiProduksi', form.tglMulaiProduksi || undefined)}
        </div>

        {/* Tabel bahan per kategori */}
        <div className={LINE_WRAP}>
          <table className={LINE_TABLE}>
            <thead className={LINE_THEAD}>
              <tr>
                <th scope="col" rowSpan={2} className={`${LINE_TH} w-10`}>No</th>
                <th scope="col" rowSpan={2} className={`${LINE_TH} min-w-48`}>Nama Bahan</th>
                <th scope="col" rowSpan={2} className={`${LINE_TH} min-w-24`}>Satuan</th>
                <th scope="colgroup" colSpan={3} className={`${LINE_TH} text-center`}>Dimension</th>
                <th scope="col" rowSpan={2} className={`${LINE_TH} min-w-24`}>Jumlah<br />Satuan</th>
                <th scope="col" rowSpan={2} className={`${LINE_TH} min-w-24`}>Jumlah<br />Order</th>
                <th scope="col" rowSpan={2} className={`${LINE_TH} min-w-32`}>Harga<br />Satuan</th>
                <th scope="col" rowSpan={2} className={`${LINE_TH} min-w-32`}>Harga<br />Total</th>
                <th scope="col" rowSpan={2} className={`${LINE_TH} min-w-40`}>Keterangan</th>
              </tr>
              <tr>
                <th scope="col" className={`${LINE_TH} min-w-16`}>P</th>
                <th scope="col" className={`${LINE_TH} min-w-16`}>L</th>
                <th scope="col" className={`${LINE_TH} min-w-16`}>T</th>
              </tr>
            </thead>
            <tbody className="text-gray-800">
              {KATEGORI_BAHAN.map((kategori, k) => (
                <React.Fragment key={kategori}>
                  {/* Baris judul kategori: nomor + nama kategori, sisanya sel kosong */}
                  <tr>
                    <td className={`${LINE_TD} text-center text-xs text-gray-800`}>{k + 1}.</td>
                    <td className={`${LINE_TD} text-xs font-medium text-gray-800 uppercase`}>{kategori}</td>
                    {Array.from({ length: 8 }).map((_, i) => (
                      <td key={i} className={LINE_TD} />
                    ))}
                    <td className={`${LINE_TD} text-right`}>
                      <button
                        type="button"
                        onClick={() => tambahBaris(k)}
                        aria-label={`Tambah baris ${kategori}`}
                        title="Tambah baris"
                        className="inline-flex items-center justify-center w-5 h-5 text-primary hover:bg-primary-tint rounded transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                  {form.bahan[k].map((row, b) => (
                    <tr key={b}>
                      <td className={LINE_TD} />
                      <td className={LINE_TD}>{cellInput(k, b, 'namaBahan', 'Nama bahan')}</td>
                      <td className={LINE_TD}>{cellInput(k, b, 'satuan', 'Satuan')}</td>
                      <td className={LINE_TD}>{cellInput(k, b, 'panjang', 'Panjang', 'desimal')}</td>
                      <td className={LINE_TD}>{cellInput(k, b, 'lebar', 'Lebar', 'desimal')}</td>
                      <td className={LINE_TD}>{cellInput(k, b, 'tinggi', 'Tinggi', 'desimal')}</td>
                      <td className={LINE_TD}>{cellInput(k, b, 'jumlahSatuan', 'Jumlah satuan', 'desimal')}</td>
                      <td className={LINE_TD}>{cellInput(k, b, 'jumlahOrder', 'Jumlah order', 'desimal')}</td>
                      <td className={LINE_TD}>{cellInput(k, b, 'hargaSatuan', 'Harga satuan', 'bulat')}</td>
                      <td className={`${LINE_TD} px-2 text-right text-xs`}>{formatAngka(hitungTotal(row))}</td>
                      <td className={LINE_TD}>{cellInput(k, b, 'keterangan', 'Keterangan')}</td>
                    </tr>
                  ))}
                  <tr>
                    <td colSpan={9} className={`${LINE_TD} px-2 text-right text-xs font-bold text-gray-900 uppercase`}>Subtotal {kategori}</td>
                    <td className={`${LINE_TD} px-2 text-right text-xs font-semibold`}>{formatAngka(subtotal(form.bahan[k]))}</td>
                    <td className={LINE_TD} />
                  </tr>
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-4 text-right text-sm font-bold text-gray-900">Grand Total: Rp. {formatAngka(grandTotal)}</p>

        {formError && <p role="alert" className={`mt-4 ${FORM_ERROR}`}>{formError}</p>}
        {notice && <p role="status" className="mt-4 p-3 bg-green-50 text-green-700 text-sm rounded-lg">{notice}</p>}

        <div className={`mt-6 ${FORM_FOOTER}`}>
          {!locked && (
            <>
              {canPublish && <Button type="button" variant="outline" onClick={handlePublish} disabled={busy}>Publish</Button>}
              <Button type="submit" disabled={busy}>{busy ? 'Menyimpan...' : 'Simpan'}</Button>
            </>
          )}
        </div>
        </fieldset>
      </form>
    </div>
  );
}