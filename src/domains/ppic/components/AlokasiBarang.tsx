"use client";

import { Button, buttonVariants } from '@/components/ui/button';
import { useState } from 'react';
import { useCan } from '@/domains/auth/user-context';
import NoPermission from './NoPermission';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { allocateSpkInternal, getSpkInternal } from '@/domains/ppic/api';
import { useDokubahSearch } from '@/domains/ppic/use-dokubah-search';
import SearchableSelect from '@/shared/components/SearchableSelect';
import { ApiError } from '@/shared/lib/api-client';
import { useApiData } from '@/shared/lib/use-api-data';
import { spk_internal_path } from '@/domains/ppic/data/spk-internal';
import { INTEGER_INPUT, digitsOnly } from '@/shared/lib/input';
import { FIELD_GRID, FORM_ERROR, FORM_FOOTER, INPUT, LABEL, TEXTAREA } from '@/shared/components/form-styles';
import PageTitle from '@/shared/components/PageTitle';

export default function AlokasiBarangPPIC() {
  const canAllocate = useCan('spk-internal.allocate');
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: spk, loading, error } = useApiData(
    () => getSpkInternal(id).catch((err) => { if (err instanceof ApiError && err.status === 404) return null; throw err; }),
    `spk|${id}`,
    'Gagal memuat SPK Internal.',
  );
  const { rows: dokubahRows, onSearch: searchDokubah, pending: dokubahPending, error: dokubahError } = useDokubahSearch();
  const [spkKlien, setSpkKlien] = useState('');
  const [spkKlienLabel, setSpkKlienLabel] = useState('');
  const [jumlah, setJumlah] = useState('');
  const [catatan, setCatatan] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const header = (
    <div className="flex items-center gap-3 mb-6">
      <Link href={spk_internal_path} replace aria-label="Kembali ke SPK Internal & Mutasi Stok" className="text-gray-800 hover:opacity-70 transition-opacity">
        <ArrowLeft className="w-5 h-5" strokeWidth={2.5} />
      </Link>
      <PageTitle title="Alokasikan barang" />
    </div>
  );

  if (!canAllocate) return <NoPermission action="mengalokasikan barang" />;

  if (!spk) {
    return (
      <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
        {header}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 px-6 py-10 text-center text-gray-400 italic">
          {loading ? 'Memuat data...' : error || 'SPK Internal tidak ditemukan.'}
        </div>
      </div>
    );
  }

  // Stock bebas = stok yang belum dikaitkan ke SPK klien mana pun
  const stockBebas = spk.totalBisaPakai;

  const handleKaitkan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const jumlahMutasi = Number(jumlah);
    if (!spkKlien) {
      setFormError('Pilih SPK Klien terlebih dahulu.');
      return;
    }
    if (jumlah.trim() === '' || !Number.isInteger(jumlahMutasi) || jumlahMutasi <= 0) {
      setFormError('Jumlah Mutasi wajib diisi dengan angka bulat lebih dari 0.');
      return;
    }
    if (jumlahMutasi > stockBebas) {
      setFormError(`Jumlah Mutasi tidak boleh melebihi stock bebas (${stockBebas} pcs).`);
      return;
    }
    setFormError('');
    setSaving(true);
    try {
      // the API only takes jumlah; SPK Klien and catatan are not stored yet
      await allocateSpkInternal(spk.id, jumlahMutasi);
      router.replace(spk_internal_path);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Gagal mengaitkan stock.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
      {header}

      <form onSubmit={handleKaitkan} noValidate className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <fieldset disabled={saving} className="min-w-0 border-0 p-0 m-0">
          <dl className="mb-4 flex flex-wrap gap-x-8 gap-y-1 text-sm">
            <div><dt className="inline text-gray-500">No. SPK Internal: </dt><dd className="inline font-medium text-gray-900">{spk.noSpk}</dd></div>
            <div><dt className="inline text-gray-500">SKU &amp; Nama Barang: </dt><dd className="inline font-medium text-gray-900">{spk.sku} - {spk.namaBarang}</dd></div>
            <div><dt className="inline text-gray-500">Stock bebas: </dt><dd className={`inline font-medium ${stockBebas === 0 ? 'text-red-600' : 'text-gray-900'}`}>{stockBebas} pcs</dd></div>
          </dl>
          <div className={FIELD_GRID}>
            <div className="sm:col-span-2">
              <p className={LABEL}>Pilih SPK Klien</p>
              <SearchableSelect
                value={spkKlien}
                onChange={(v) => { const d = dokubahRows.find((item) => item.noSpk === v); setSpkKlien(v); setSpkKlienLabel(d ? `${v} - ${d.client}` : v === spkKlien ? spkKlienLabel : v); }}
                onSearch={searchDokubah}
                pending={dokubahPending}
                // SPK Klien terpilih tetap ada di pilihan walau di luar hasil pencarian terakhir
                options={[
                  ...(spkKlien && !dokubahRows.some((item) => item.noSpk === spkKlien) ? [{ value: spkKlien, label: spkKlienLabel }] : []),
                  ...dokubahRows.map((item) => ({ value: item.noSpk, label: `${item.noSpk} - ${item.client}` })),
                ]}
                placeholder="Pilih SPK Klien"
                aria-label="Pilih SPK Klien"
                className={INPUT}
              />
            </div>
            <div>
              <label htmlFor="alokasi-jumlah" className={LABEL}>Jumlah Mutasi</label>
              <input id="alokasi-jumlah" {...INTEGER_INPUT} maxLength={9} value={jumlah} onChange={(e) => setJumlah(digitsOnly(e.target.value))} placeholder="0" className={`${INPUT} text-right`} />
            </div>
          </div>

          <div className="mt-4 max-w-4xl">
            <label htmlFor="alokasi-catatan" className={LABEL}>Catatan</label>
            <textarea id="alokasi-catatan" rows={4} maxLength={500} value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="Tulis catatan (opsional)" className={`${TEXTAREA} resize-y`} />
          </div>

          {(formError || dokubahError) && <p role="alert" className={`mt-4 ${FORM_ERROR}`}>{formError || dokubahError}</p>}
          {stockBebas === 0 && (
            <p className="mt-4 p-3 bg-amber-50 text-amber-700 text-sm rounded-lg">
              Stock bebas barang ini sudah habis, jadi tidak ada yang bisa dikaitkan ke SPK Klien.
            </p>
          )}

          <div className={`mt-6 ${FORM_FOOTER}`}>
            <Link href={spk_internal_path} replace className={buttonVariants({ variant: 'outline' })}>Batal</Link>
            <Button type="submit" disabled={stockBebas === 0}>Kaitkan</Button>
          </div>
        </fieldset>
      </form>
    </div>
  );
}
