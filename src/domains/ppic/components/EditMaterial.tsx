"use client";

import { FORM_ERROR, FORM_FOOTER, LINE_CELL, LINE_INPUT, LINE_TABLE, LINE_TD, LINE_TD_READONLY, LINE_TH, LINE_THEAD, LINE_WRAP } from '@/shared/components/form-styles';
import { Button, buttonVariants } from '@/components/ui/button';
import React, { useState } from 'react';
import { useDirty, useUnsavedChanges } from '@/shared/hooks/useUnsavedChanges';
import { useCan } from '@/domains/auth/user-context';
import NoPermission from './NoPermission';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import {
  dokubah_path,
  formatAngka,
  viewDokubahPath,
  type BahanDokubah,
  type DokubahItem,
} from '@/domains/ppic/data/dokubah';
import { getDokubah, replaceDokubahMaterials } from '@/domains/ppic/api';
import { ApiError } from '@/shared/lib/api-client';
import { useApiData } from '@/shared/lib/use-api-data';
import { INTEGER_INPUT, digitsOnly } from '@/shared/lib/input';
import PageTitle from '@/shared/components/PageTitle';

// Struktur data terpadu agar baris bawaan API dan baris baru dikelola dalam satu state tunggal
type BahanDraftRow = {
  id: string; // ID unik internal untuk kestabilan key rendering
  isNew: boolean; // Penanda baris baru (agar bisa input kodeBarang & namaBahan)
  kodeBarang: string;
  namaBahan: string;
  satuan: string;
  kuota: string;
  hargaSatuan: string;
  keterangan: string;
};

const toDraftRow = (b: BahanDokubah): BahanDraftRow => ({
  id: `existing-${b.kodeBarang}`,
  isNew: false,
  kodeBarang: b.kodeBarang,
  namaBahan: b.namaBahan,
  satuan: b.satuan,
  kuota: String(b.kuota),
  hargaSatuan: String(b.hargaSatuan),
  keterangan: b.keterangan || '',
});

const createEmptyRow = (): BahanDraftRow => ({
  id: `new-row-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
  isNew: true,
  kodeBarang: '',
  namaBahan: '',
  satuan: '',
  kuota: '',
  hargaSatuan: '0',
  keterangan: '',
});

const isAngkaValid = (value: string) => value.trim() !== '' && Number.isFinite(Number(value)) && Number(value) >= 0;
const isRowKosong = (row: BahanDraftRow) => 
  row.kodeBarang.trim() === '' && row.namaBahan.trim() === '' && row.kuota.trim() === '' && row.satuan.trim() === '';

export default function EditMaterialPPIC() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error } = useApiData(() => getDokubah(Number(id)), id, 'Gagal memuat Dokubah.');
  return <EditMaterialForm key={data?.id ?? 'loading'} dokubah={data} message={loading ? 'Memuat data...' : error || 'Dokubah tidak ditemukan.'} />;
}
function EditMaterialForm({ dokubah, message }: { dokubah?: DokubahItem; message: string }) {
  const router = useRouter();
  const canUpdate = useCan('dokubah.update');
  const [draft, setDraft] = useState<BahanDraftRow[]>(() => dokubah?.bahan.map(toDraftRow) ?? []);
  const [showError, setShowError] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);
  const { dirty, markSaved } = useDirty(draft, !!dokubah);
  useUnsavedChanges(dirty);

  const searchParams = useSearchParams();
  const from = searchParams.get('from');
  const backHref = dokubah ? (from === 'edit-dokubah' ? viewDokubahPath(dokubah.id) : dokubah_path) : dokubah_path;

  // Fungsi manajemen baris dinamis
  const tambahBaris = () => setDraft((prev) => [...prev, createEmptyRow()]);
  const hapusBaris = (id: string) => setDraft((prev) => prev.filter((b) => b.id !== id));

  const handleRowChange = (id: string, field: keyof Omit<BahanDraftRow, 'id' | 'isNew'>, value: string) => {
    setDraft((prev) => prev.map((b) => (b.id === id ? { ...b, [field]: value } : b)));
  };

  const header = (
    <div className="flex items-center gap-3 mb-6">
      <Link href={backHref} replace aria-label="Kembali" className="text-gray-800 hover:opacity-70 transition-opacity">
        <ArrowLeft className="w-5 h-5" strokeWidth={2.5} />
      </Link>
      <PageTitle title="Edit material" />
    </div>
  );

  if (!canUpdate) return <NoPermission action="mengubah material Dokubah" />;

  if (!dokubah) {
    return (
      <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
        {header}
        <div className="bg-white px-6 py-10 text-center text-gray-400 italic">
          {message}
        </div>
      </div>
    );
  }

  // Filter baris kosong agar tidak ikut memicu validasi error
  const activeRows = draft.filter((b) => !b.isNew || !isRowKosong(b));
  const hasInvalid = activeRows.some((b) => !isAngkaValid(b.kuota) || !isAngkaValid(b.hargaSatuan) || !b.kodeBarang.trim() || !b.namaBahan.trim());

  const handleSimpan = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError('');
    if (hasInvalid) {
      setShowError(true);
      return;
    }
    if (activeRows.length === 0) {
      setSaveError('Dokubah harus punya minimal satu bahan.');
      return;
    }

    // Cek duplikasi kode barang
    const kodeList = activeRows.map((b) => b.kodeBarang.trim().toLowerCase());
    if (new Set(kodeList).size !== kodeList.length) {
      setSaveError('Kode Barang tidak boleh ada yang sama di dalam satu Dokubah.');
      return;
    }

    setSaveError('');
    setSaving(true);
    try {
      await replaceDokubahMaterials(
        dokubah.id,
        activeRows.map((b) => ({
          kodeBarang: b.kodeBarang.trim(),
          namaBahan: b.namaBahan.trim(),
          satuan: b.satuan.trim() || 'Pcs',
          kuota: Number(b.kuota),
          hargaSatuan: Number(b.hargaSatuan),
          keterangan: b.keterangan.trim(),
        })),
      );
      markSaved();
      router.replace(viewDokubahPath(dokubah.id));
    } catch (err) {
      setSaveError(err instanceof ApiError ? err.message : 'Gagal menyimpan material.');
      setSaving(false);
    }
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
      {header}

      <form onSubmit={handleSimpan} noValidate className="bg-white">
        <fieldset disabled={saving} className="min-w-0 border-0 p-0 m-0">
          {/* Info SPK */}
          <dl className="flex flex-wrap gap-x-8 gap-y-1 text-sm">
            <div><dt className="inline text-gray-500">Nomor SPK: </dt><dd className="inline font-medium text-gray-900">{dokubah.noSpk}</dd></div>
            <div><dt className="inline text-gray-500">Nama Client: </dt><dd className="inline font-medium text-gray-900">{dokubah.client}</dd></div>
          </dl>

          {/* Tabel material */}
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
                  <th scope="col" className={`${LINE_TH} w-10`}><span className="sr-only">Aksi</span></th>
                </tr>
              </thead>
              <tbody>
                {draft.map((row, index) => {
                  const nomor = index + 1;
                  const satuan = row.satuan.trim();
                  const kosong = isRowKosong(row);
                  return (
                    <tr key={index}>
                      <td className={`${LINE_TD_READONLY} text-center`}>{nomor}</td>
                      <td className={LINE_TD}>
                        <input type="text" value={row.kodeBarang} maxLength={191} onChange={(e) => handleRowChange(row.id, 'kodeBarang', e.target.value)} placeholder="Contoh: BRG-001" aria-label={`Kode barang baris ${nomor}`} className={LINE_INPUT} />
                      </td>
                      <td className={LINE_TD}>
                        <input type="text" value={row.namaBahan} maxLength={191} onChange={(e) => handleRowChange(row.id, 'namaBahan', e.target.value)} placeholder="Nama & spesifikasi bahan" aria-label={`Nama dan spesifikasi bahan baris ${nomor}`} className={LINE_INPUT} />
                      </td>
                      <td className={LINE_TD}>
                        <input
                          {...INTEGER_INPUT}
                          maxLength={9}
                          value={row.kuota}
                          onChange={(e) => handleRowChange(row.id, 'kuota', digitsOnly(e.target.value))}
                          placeholder="0"
                          aria-label={`Kuota alokasi baris ${nomor}`}
                          aria-invalid={showError && !kosong && !isAngkaValid(row.kuota)}
                          className={`${LINE_INPUT} text-right aria-invalid:border-red-400 aria-invalid:bg-red-50`}
                        />
                      </td>
                      <td className={LINE_TD}>
                        <input type="text" value={row.satuan} maxLength={50} onChange={(e) => handleRowChange(row.id, 'satuan', e.target.value)} placeholder="Satuan" aria-label={`Satuan baris ${nomor}`} className={LINE_INPUT} />
                      </td>
                      {/* Dokubah baru belum punya pengambilan, jadi realisasi 0 dan sisa = kuota */}
                      <td className={`${LINE_TD_READONLY} text-right`}>{kosong ? '' : `0 ${satuan}`}</td>
                      <td className={`${LINE_TD_READONLY} text-right`}>{isAngkaValid(row.kuota) ? `${formatAngka(Number(row.kuota))} ${satuan}` : ''}</td>
                      <td className={`${LINE_CELL} text-center`}>
                        <button type="button" onClick={() => hapusBaris(row.id)} aria-label={`Hapus baris ${nomor}`} title="Hapus baris" className="inline-flex h-9 w-full items-center justify-center text-gray-400 hover:text-red-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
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

          {saveError && <p role="alert" className={`mt-4 ${FORM_ERROR}`}>{saveError}</p>}

          <div className={`mt-6 ${FORM_FOOTER}`}>
            <Link href={backHref} replace className={buttonVariants({ variant: 'outline' })}>Batal</Link>
            <Button type="submit">{saving ? 'Menyimpan...' : 'Simpan Perubahan'}</Button>
          </div>
        </fieldset>
      </form>
    </div>
  );
}
