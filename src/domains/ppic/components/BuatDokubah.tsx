"use client";

import { FIELD_GRID, INPUT, FORM_ERROR, FORM_FOOTER, LABEL, LINE_INPUT, LINE_TABLE, LINE_TD, LINE_TD_READONLY, LINE_TH, LINE_THEAD, LINE_WRAP } from '@/shared/components/form-styles';
import DatePicker from '@/shared/components/DatePicker';
import { Button } from '@/components/ui/button';
import { useState } from 'react';
import { useDirty, useUnsavedChanges } from '@/shared/hooks/useUnsavedChanges';
import { useCan } from '@/domains/auth/user-context';
import NoPermission from './NoPermission';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Plus } from 'lucide-react';
import { dokubah_path, formatAngka, type StatusDokubah } from '@/domains/ppic/data/dokubah';
import { createDokubah } from '@/domains/ppic/api';
import { useSpkSearch } from '@/domains/ppic/use-spk-search';
import { ApiError } from '@/shared/lib/api-client';
import { INTEGER_INPUT, digitsOnly } from '@/shared/lib/input';
import SearchableSelect from '@/shared/components/SearchableSelect';
import PageTitle from '@/shared/components/PageTitle';

// Kuota disimpan sebagai teks selama diisi supaya kolomnya boleh dikosongkan dulu
type BahanRow = { kodeBarang: string; namaBahan: string; kuota: string; satuan: string };

const JUMLAH_BARIS_AWAL = 5;

const emptyRow: BahanRow = { kodeBarang: '', namaBahan: '', kuota: '', satuan: '' };
const emptyForm = { noSpk: '', client: '', tanggalMulai: '', tanggalSelesai: '' };

const isRowKosong = (row: BahanRow) => Object.values(row).every((value) => value.trim() === '');
const isAngkaValid = (value: string) => value.trim() !== '' && Number.isFinite(Number(value)) && Number(value) >= 0;

export default function BuatDokubahPPIC() {
  const canCreate = useCan('dokubah.create');
  const router = useRouter();
  const [form, setForm] = useState(emptyForm);
  const [rows, setRows] = useState<BahanRow[]>(() => Array.from({ length: JUMLAH_BARIS_AWAL }, () => ({ ...emptyRow })));
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const { dirty, markSaved } = useDirty({ form, rows });
  useUnsavedChanges(dirty);
  const spk = useSpkSearch(form.noSpk);

  const handleRowChange = (index: number, field: keyof BahanRow, value: string) => {
    setRows((prev) => prev.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  };

  const tambahBaris = () => setRows((prev) => [...prev, { ...emptyRow }]);

  // Baris yang dibiarkan kosong tidak ikut disimpan
  const validasi = (status: StatusDokubah, rowsTerisi: BahanRow[]) => {
    if (!form.noSpk || !form.tanggalMulai || !form.tanggalSelesai) {
      return 'SPK / Proyek, Tanggal Mulai, dan Tanggal Selesai wajib diisi.';
    }
    if (form.tanggalSelesai < form.tanggalMulai) {
      return 'Tanggal Selesai tidak boleh sebelum Tanggal Mulai.';
    }
    if (rowsTerisi.some((row) => !row.kodeBarang.trim() || !row.namaBahan.trim() || !isAngkaValid(row.kuota))) {
      return 'Setiap baris bahan yang diisi wajib punya Kode Barang, Nama & Spesifikasi Bahan, dan Kuota Alokasi (angka 0 atau lebih).';
    }
    const kodeList = rowsTerisi.map((row) => row.kodeBarang.trim().toLowerCase());
    if (new Set(kodeList).size !== kodeList.length) {
      return 'Kode Barang tidak boleh sama dalam satu Dokubah.';
    }
    if (status === 'Pending' && rowsTerisi.length === 0) {
      return 'Isi minimal satu bahan sebelum Rilis.';
    }
    return '';
  };

  // Simpan Draft -> status Draft, Rilis -> status Pending (menunggu approval)
  const handleSimpan = async (status: StatusDokubah) => {
    if (saving) return;
    const rowsTerisi = rows.filter((row) => !isRowKosong(row));
    const error = validasi(status, rowsTerisi);
    if (error) {
      setFormError(error);
      return;
    }
    setFormError('');
    setSaving(true);
    try {
      await createDokubah({
        noSpk: form.noSpk,
        tanggalMulai: form.tanggalMulai,
        tanggalSelesai: form.tanggalSelesai,
        status: status === 'Pending' ? 'PENDING' : 'DRAFT',
        // totalAnggaran is computed by the server from kuota * hargaSatuan
        bahan: rowsTerisi.map((row) => ({
          kodeBarang: row.kodeBarang.trim(),
          namaBahan: row.namaBahan.trim(),
          satuan: row.satuan.trim(),
          hargaSatuan: 0,
          kuota: Number(row.kuota),
          keterangan: '',
        })),
      });
      markSaved();
      router.replace(dokubah_path);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Gagal menyimpan Dokubah.');
      setSaving(false);
    }
  };

  if (!canCreate) return <NoPermission action="membuat Dokubah" />;

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
      <div className="flex items-center gap-3 mb-6">
        <Link href={dokubah_path} replace aria-label="Kembali ke daftar Dokubah" className="text-gray-800 hover:opacity-70 transition-opacity">
          <ArrowLeft className="w-5 h-5" strokeWidth={2.5} />
        </Link>
        <PageTitle title="Buat dokubah" />
      </div>

      <div className="bg-white">
        <fieldset disabled={saving} className="min-w-0 border-0 p-0 m-0">
          {/* Info SPK */}
          <div className={FIELD_GRID}>
            <div>
              <p className={LABEL}>Pilih SPK / Proyek</p>
              <SearchableSelect
                value={form.noSpk}
                onChange={(noSpk) => setForm({ ...form, noSpk, client: spk.options.find((t) => t.noSpk === noSpk)?.client ?? '' })}
                onSearch={spk.onSearch}
                options={spk.options.map((t) => ({ value: t.noSpk, label: t.noSpk }))}
                placeholder={spk.error || 'No. SPK / Nama Proyek'}
                aria-label="Pilih SPK / Proyek"
                className={INPUT}
              />
            </div>
            <div>
              <label htmlFor="buat-dokubah-mulai" className={LABEL}>Tanggal Mulai</label>
              <DatePicker id="buat-dokubah-mulai" aria-label="Tanggal Mulai" value={form.tanggalMulai} onChange={(tanggalMulai) => setForm({ ...form, tanggalMulai })} className="h-10 w-full" />
            </div>
            <div>
              <label htmlFor="buat-dokubah-selesai" className={LABEL}>Tanggal Selesai</label>
              <DatePicker id="buat-dokubah-selesai" aria-label="Tanggal Selesai" value={form.tanggalSelesai} min={form.tanggalMulai || undefined} onChange={(tanggalSelesai) => setForm({ ...form, tanggalSelesai })} className="h-10 w-full" />
            </div>
          </div>
          <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-1 text-sm">
            <div><dt className="inline text-gray-500">Nama Client: </dt><dd className="inline font-medium text-gray-900">{form.client || '-'}</dd></div>
            <div><dt className="inline text-gray-500">Status Dokubah: </dt><dd className="inline font-medium text-gray-900">Draft</dd></div>
          </dl>

          {/* Tabel bahan */}
          <div className={LINE_WRAP}>
            <table className={LINE_TABLE}>
              <thead className={LINE_THEAD}>
                <tr>
                  <th scope="col" className={`${LINE_TH} w-10`}>No</th>
                  <th scope="col" className={`${LINE_TH} min-w-36`}>Kode Barang</th>
                  <th scope="col" className={`${LINE_TH} min-w-64`}>Nama &amp; Spesifikasi Bahan</th>
                  <th scope="col" className={`${LINE_TH} w-28 text-right`}>Kuota Alokasi</th>
                  <th scope="col" className={`${LINE_TH} w-24`}>Satuan</th>
                  <th scope="col" className={`${LINE_TH} w-32 text-right`}>Realisasi</th>
                  <th scope="col" className={`${LINE_TH} w-32 text-right`}>Sisa Kuota</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => {
                  const nomor = index + 1;
                  const satuan = row.satuan.trim();
                  const kosong = isRowKosong(row);
                  return (
                    <tr key={index}>
                      <td className={`${LINE_TD_READONLY} text-center`}>{nomor}</td>
                      <td className={LINE_TD}>
                        <input type="text" value={row.kodeBarang} maxLength={191} onChange={(e) => handleRowChange(index, 'kodeBarang', e.target.value)} placeholder="Contoh: BRG-001" aria-label={`Kode barang baris ${nomor}`} className={LINE_INPUT} />
                      </td>
                      <td className={LINE_TD}>
                        <input type="text" value={row.namaBahan} maxLength={191} onChange={(e) => handleRowChange(index, 'namaBahan', e.target.value)} placeholder="Nama & spesifikasi bahan" aria-label={`Nama dan spesifikasi bahan baris ${nomor}`} className={LINE_INPUT} />
                      </td>
                      <td className={LINE_TD}>
                        <input {...INTEGER_INPUT} maxLength={9} value={row.kuota} onChange={(e) => handleRowChange(index, 'kuota', digitsOnly(e.target.value))} placeholder="0" aria-label={`Kuota alokasi baris ${nomor}`} className={`${LINE_INPUT} text-right`} />
                      </td>
                      <td className={LINE_TD}>
                        <input type="text" value={row.satuan} maxLength={50} onChange={(e) => handleRowChange(index, 'satuan', e.target.value)} placeholder="Satuan" aria-label={`Satuan baris ${nomor}`} className={LINE_INPUT} />
                      </td>
                      {/* Dokubah baru belum punya pengambilan, jadi realisasi 0 dan sisa = kuota */}
                      <td className={`${LINE_TD_READONLY} text-right`}>{kosong ? '' : `0 ${satuan}`}</td>
                      <td className={`${LINE_TD_READONLY} text-right`}>{isAngkaValid(row.kuota) ? `${formatAngka(Number(row.kuota))} ${satuan}` : ''}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <Button type="button" variant="ghost" onClick={tambahBaris} className="mt-2 gap-1.5 text-primary hover:text-primary/90">
            <Plus className="w-4 h-4" />
            Tambah Baris
          </Button>

          {formError && <p role="alert" className={`mt-4 ${FORM_ERROR}`}>{formError}</p>}

          <div className={`mt-6 ${FORM_FOOTER}`}>
            <Button type="button" variant="outline" onClick={() => handleSimpan('Draft')}>Simpan Draft</Button>
            <Button type="button" onClick={() => handleSimpan('Pending')}>Rilis</Button>
          </div>
        </fieldset>
      </div>
    </div>
  );
}
