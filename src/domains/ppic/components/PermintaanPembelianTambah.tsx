"use client";

import { Button } from '@/components/ui/button';
import { randomId } from '@/shared/lib/random-id';
import React, { useState, useRef, useEffect } from 'react';
import { useCan } from '@/domains/auth/user-context';
import NoPermission from './NoPermission';
import { useRouter } from 'next/navigation';
import { createPurchaseRequest, editPurchaseRequest, listTrackingSpk, resubmitApproval } from '@/domains/ppic/api';
import { permintaan_pembelian_path, type PermintaanPembelian } from '@/domains/ppic/data/pembelian';
import { PILIHAN_PEMOHON_PEMBELIAN } from '@/domains/ppic/data/pemohon-pembelian';
import { todayIso } from '@/domains/inventory/date';
import { ApiError } from '@/shared/lib/api-client';
import { useItemSearch } from '@/domains/inventory/use-item-search';
import { getItem, listItemCategories, listItemUnits } from '@/domains/inventory/api';
import { useApiData } from '@/shared/lib/use-api-data';
import SelectField from '@/shared/components/SelectField';
import DatePicker from '@/shared/components/DatePicker';
import { FIELD_GRID, FORM_ERROR, FORM_FOOTER, LABEL } from '@/shared/components/form-styles';
import PermintaanPembelianBarisTable, { barisTerisi, emptyRow, perluKategori, type Row } from './PermintaanPembelianBarisTable';
import PermintaanPembelianPreviewModal from './PermintaanPembelianPreviewModal';
import type { ItemListRow } from '@/domains/inventory/types';
import RekomendasiStokMinimum, { qtySaranRestock } from './RekomendasiStokMinimum';
import { gudang_permintaan_pembelian_path } from '@/domains/inventory/permintaan-pembelian';
import { cetakFormPermintaanPembelian, penyetujuPermintaanPembelian } from '@/domains/ppic/print-permintaan-pembelian';
import { formatDate } from '@/shared/lib/format-date';
import Notice from "@/shared/components/Notice";
import PageTitle from '@/shared/components/PageTitle';
import { useDirty, useUnsavedChanges } from '@/shared/hooks/useUnsavedChanges';

const kolomWajib = (r: Row, gudang: boolean) => [r.namaBarang, r.qty, r.satuan, r.proyek, ...(perluKategori(r, gudang) ? [r.kategori] : [])];

export default function TambahPermintaanPembelianPPIC({ permintaan, basePath = permintaan_pembelian_path, editing = false, initialPemohon, readOnlyPemohon = false, identitasBelumLengkap = false }: { permintaan?: PermintaanPembelian; basePath?: string; editing?: boolean; initialPemohon?: { bagian: string; namaPemohon: string; jabatan: string }; readOnlyPemohon?: boolean; identitasBelumLengkap?: boolean }) {
  const router = useRouter();
  const isGudang = basePath === gudang_permintaan_pembelian_path;
  const canCreate = useCan("purchase-request.create");
  const [header, setHeader] = useState({
    periode: permintaan?.periode ?? "",
    bagian: permintaan?.bagian ?? initialPemohon?.bagian ?? "",
    namaPemohon: permintaan?.nama ?? initialPemohon?.namaPemohon ?? "",
    jabatan: permintaan?.jabatan ?? initialPemohon?.jabatan ?? "",
    tanggalPengajuan: permintaan?.tanggal ?? todayIso(),
  });

  const [tableData, setTableData] = useState<Row[]>(() => {
    const rows = (permintaan?.barang ?? []).map((b) => ({ ...emptyRow, ...b, noSpk: b.noSpk ?? "", supplier: isGudang ? "" : b.supplier ?? "", keterangan: b.keterangan ?? "", tanggal: b.tanggal ?? "", dikirimTanggal: b.deadlineTanggal ?? "", qty: String(b.qty) }));
    return rows.length > 0 ? rows : [{ ...emptyRow }];
  });
  // Stok diisi otomatis dari master, jadi tidak dihitung sebagai perubahan pengguna.
  const { dirty, markSaved } = useDirty({ header, rows: tableData.map(({ stok: _stok, ...row }) => row) });
  useUnsavedChanges(dirty);
  const submitting = useRef(false);
  // Satu kunci per draf: dipakai ulang saat mengulang dengan isian yang sama, baru bila isian berubah.
  const draftKey = useRef({ key: '', payload: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(false);
  // Setelah Periksa pertama, baris yang kurang diberi tanda.
  const [dicoba, setDicoba] = useState(false);
  // Server errors per row, keyed by the row index in tableData.
  const [rowErrors, setRowErrors] = useState<Record<number, string>>({});
  const itemSearch = useItemSearch();
  const itemError = itemSearch.error;
  const { data: daftarKategori, error: kategoriError } = useApiData(
    () => isGudang && canCreate ? listItemCategories() : Promise.resolve([]),
    `permintaan-kategori|${isGudang}|${canCreate}`,
    'Gagal memuat daftar kategori.',
  );
  const { data: daftarSatuan, error: satuanError } = useApiData(
    () => isGudang && canCreate ? listItemUnits() : Promise.resolve([]),
    `permintaan-satuan|${isGudang}|${canCreate}`,
    'Gagal memuat daftar satuan.',
  );
  // Satuan yang tersimpan di permintaan lama tetap tampil walau tidak ada di master.
  const opsiSatuan = (terpilih: string) => {
    const nama = (daftarSatuan ?? []).map((u) => u.name);
    return terpilih && !nama.includes(terpilih) ? [terpilih, ...nama] : nama;
  };

  const { data: daftarProyek, loading: proyekLoading, error: proyekError } = useApiData(
    () => canCreate ? listTrackingSpk() : Promise.resolve([]),
    `permintaan-daftar-proyek|${canCreate}`,
    'Gagal memuat daftar proyek.',
  );
  const pilihanProyek = [...new Set((daftarProyek ?? []).map((spk) => spk.client?.trim()).filter((name): name is string => !!name && name !== '-'))]
    .sort((a, b) => a.localeCompare(b))
    .map((name) => ({ value: name, label: name }));

  const pilihanSpk = (row: Row) => {
    const opsi = (daftarProyek ?? []).filter((spk) => spk.client?.trim() === row.proyek).map((spk) => ({ value: spk.noSpk, label: spk.noSpk }));
    return row.noSpk && !opsi.some((option) => option.value === row.noSpk) ? [{ value: row.noSpk, label: row.noSpk }, ...opsi] : opsi;
  };
  const detailSpk = (noSpk: string) => {
    const spk = noSpk ? (daftarProyek ?? []).find((candidate) => candidate.noSpk === noSpk) : undefined;
    return [spk?.projectName, spk?.tanggalMasuk ? `Masuk ${formatDate(spk.tanggalMasuk)}` : ''].filter(Boolean).join(' · ');
  };

  const handleChange = (index: number, field: keyof Row, value: string) => {
    setTableData((prev) => prev.map((row, i) => (i === index ? { ...row, [field]: value, ...(field === 'namaBarang' ? { itemId: undefined, stok: null, satuan: '', kategori: '', supplier: '' } : {}) } : row)));
  };

  const pickItem = (index: number, item: ItemListRow) =>
    patchRow(index, { itemId: item.id, stok: item.stock, namaBarang: item.name, satuan: item.unit ?? '', kategori: item.category ?? '', supplier: '' });

  const patchRow = (index: number, patch: Partial<Row>) =>
    setTableData((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  const hapusBaris = (index: number) => {
    setTableData((prev) => prev.filter((_, i) => i !== index));
    setRowErrors((prev) => Object.fromEntries(
      Object.entries(prev)
        .filter(([i]) => Number(i) !== index)
        .map(([i, message]) => [Number(i) > index ? Number(i) - 1 : Number(i), message]),
    ));
  };

  // Gudang tidak menetapkan supplier; pilihan supplier dilakukan Purchasing.
  const tambahDariRekomendasi = (item: ItemListRow) => {
    const barisBaru = { ...emptyRow, itemId: item.id, stok: item.stock, namaBarang: item.name, satuan: item.unit, kategori: item.category ?? '', supplier: isGudang ? '' : item.supplierName ?? '', qty: String(qtySaranRestock(item)) };
    setTableData((rows) => {
      const kosong = rows.findIndex((row) => !barisTerisi(row));
      return kosong >= 0 ? rows.map((row, i) => (i === kosong ? barisBaru : row)) : [...rows, barisBaru];
    });
  };
  const itemIdsTerpilih = new Set(tableData.flatMap((row) => (row.itemId === undefined ? [] : [row.itemId])));

  // Stok tidak ikut payload permintaan. Untuk baris lama yang belum punya stok, ambil sekali dari master barang.
  const stokDiminta = useRef(new Set<number>());
  useEffect(() => {
    const belum = [...new Set(tableData.flatMap((row) => (row.itemId !== undefined && row.stok === null ? [row.itemId] : [])))]
      .filter((id) => !stokDiminta.current.has(id));
    for (const id of belum) {
      stokDiminta.current.add(id);
      getItem(id)
        .then((item) => setTableData((prev) => prev.map((row) => (row.itemId === id ? { ...row, stok: item.stock } : row))))
        .catch(() => { stokDiminta.current.delete(id); });
    }
  }, [tableData]);

  // Mencetak isi form saat ini (baris yang sudah terisi), tanpa menunggu disimpan.
  const handleCetak = async () => {
    try {
      await cetakFormPermintaanPembelian(header, tableData.filter(barisTerisi));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mencetak permintaan pembelian.');
    }
  };

  // Periksa: validasi lalu tampilkan preview. Tidak ada yang tersimpan sebelum dikonfirmasi.
  const handlePeriksa = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting.current || identitasBelumLengkap) return;
    const { bagian, namaPemohon, jabatan, tanggalPengajuan } = header;
    setDicoba(true);
    if (!bagian || !namaPemohon || !jabatan || !tanggalPengajuan) {
      setError("Lengkapi bagian, nama, jabatan, dan tanggal pengajuan.");
      return;
    }
    const filled = tableData.filter(barisTerisi);
    if (filled.length === 0 || filled.some((row) => kolomWajib(row, isGudang).some((v) => !v) || Number(row.qty) < 1)) {
      setError("Lengkapi semua kolom di setiap baris barang yang dipakai (Jumlah minimal 1).");
      return;
    }
    setError("");
    setPreview(true);
  };

  const handleSubmit = async () => {
    if (submitting.current) return;
    const { bagian, namaPemohon, jabatan, tanggalPengajuan, periode } = header;
    const filled = tableData.filter(barisTerisi);
    submitting.current = true;
    setSaving(true);
    setError("");
    setRowErrors({});
    try {
      const payload = {
        bagian,
        namaPemohon,
        jabatan,
        tanggalPengajuan,
        periode: periode.trim() || undefined,
        items: filled.map((row) => ({
          ...(row.itemId !== undefined ? { itemId: row.itemId } : {}),
          namaBarang: row.namaBarang.trim(),
          satuan: row.satuan.trim(),
          ...(perluKategori(row, isGudang) ? { kategori: row.kategori } : {}),
          proyek: row.proyek.trim(),
          noSpk: row.noSpk.trim() || undefined,
          supplier: isGudang ? undefined : row.supplier.trim() || undefined,
          keterangan: row.keterangan.trim() || undefined,
          tanggal: row.tanggal || undefined,
          deadlineTanggal: row.dikirimTanggal || undefined,
          qty: Number(row.qty),
        })),
        ...(permintaan?.catatan ? { notes: permintaan.catatan } : {}),
      };
      if (permintaan && editing) await editPurchaseRequest(permintaan.id, payload);
      else if (permintaan) await resubmitApproval(permintaan.id, payload);
      else {
        const body = JSON.stringify(payload);
        if (draftKey.current.payload !== body) draftKey.current = { key: randomId(), payload: body };
        await createPurchaseRequest(payload, draftKey.current.key);
        draftKey.current = { key: '', payload: '' };
      }
      markSaved();
      router.push(basePath);
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        // The API indexes errors by the submitted (filled) rows; map them back to table rows.
        const filledIndexes = tableData.flatMap((row, i) => (barisTerisi(row) ? [i] : [])); // UBAH
        const mapped: Record<number, string> = {};
        for (const [key, msgs] of Object.entries(err.errors)) {
          const m = /^items\.(\d+)\./.exec(key);
          if (m) mapped[filledIndexes[Number(m[1])]] = msgs[0];
        }
        setRowErrors(mapped);
      }
      setError(err instanceof ApiError ? err.message : "Gagal mengirim permintaan pembelian.");
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  };

  if (!canCreate) return <NoPermission action="mengajukan permintaan pembelian" />;

  const opsi = (nilai: string, daftar: readonly string[]) => [...(nilai && !daftar.includes(nilai) ? [nilai] : []), ...daftar].map((v) => ({ value: v, label: v }));
  const pilihHeader = (field: 'namaPemohon' | 'jabatan' | 'bagian', label: string, aria: string, placeholder: string) => (
    <div>
      <p className={LABEL}>{label}</p>
      <SelectField aria-label={aria} value={header[field]} onValueChange={(v) => setHeader({ ...header, [field]: v })} options={opsi(header[field], PILIHAN_PEMOHON_PEMBELIAN[field])} placeholder={placeholder} className="w-full" />
    </div>
  );
  const pesan = [error, itemError, kategoriError, satuanError, proyekError].filter(Boolean);
  const labelKonfirmasi = editing ? 'Konfirmasi simpan' : 'Konfirmasi ajukan';

  return (
    <div className="flex flex-col pb-10">
      <PageTitle title={editing ? 'Edit permintaan pembelian' : permintaan ? 'Perbaiki permintaan pembelian' : 'Ajukan permintaan pembelian'} back={{ onClick: () => router.back() }} />

      <form noValidate onSubmit={handlePeriksa} className="w-full">
        <fieldset disabled={saving} className="min-w-0 border-0 p-0 m-0">
          <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
            {readOnlyPemohon ? (
              <dl className="mb-4 flex flex-wrap gap-x-8 gap-y-1 text-sm">
                {([['Nama', header.namaPemohon], ['Jabatan', header.jabatan], ['Bagian / Sub bagian', header.bagian]] as const).map(([k, v]) => (
                  <div key={k}><dt className="inline text-gray-500">{k}: </dt><dd className="inline font-medium text-gray-900">{v || '-'}</dd></div>
                ))}
              </dl>
            ) : null}
            <div className={FIELD_GRID}>
              {!readOnlyPemohon && pilihHeader('namaPemohon', 'Nama', 'Nama pemohon', 'Pilih nama')}
              {!readOnlyPemohon && pilihHeader('jabatan', 'Jabatan', 'Jabatan', 'Pilih jabatan')}
              {!readOnlyPemohon && pilihHeader('bagian', 'Bagian / Sub bagian', 'Bagian / Sub bagian', 'Pilih bagian / sub bagian')}
              <div>
                <label htmlFor="pp-tanggal" className={LABEL}>Tanggal pengajuan</label>
                <DatePicker id="pp-tanggal" aria-label="Tanggal pengajuan" value={header.tanggalPengajuan} onChange={(v) => setHeader({ ...header, tanggalPengajuan: v })} className="h-10 w-full" />
              </div>
            </div>
            {editing && <p className="mt-4 text-sm text-gray-500">Perubahan akan mengulang proses persetujuan permintaan.</p>}

            <div className="mt-6">
              <RekomendasiStokMinimum existingItemIds={itemIdsTerpilih} onAdd={tambahDariRekomendasi} />
            </div>

            <h2 className="text-base font-semibold text-gray-900">Rincian daftar barang</h2>
            <PermintaanPembelianBarisTable
              rows={tableData}
              isGudang={isGudang}
              itemSearch={itemSearch}
              patchRow={patchRow}
              changeRow={handleChange}
              pickItem={pickItem}
              tambahBaris={() => setTableData((rows) => [...rows, { ...emptyRow }])}
              hapusBaris={hapusBaris}
              dicoba={dicoba}
              namaKategori={(daftarKategori ?? []).map((k) => k.name)}
              namaSatuan={opsiSatuan}
              pilihanProyek={pilihanProyek}
              pilihanSpk={pilihanSpk}
              detailSpk={detailSpk}
              proyekLoading={proyekLoading}
              proyekError={proyekError ?? ''}
            />
            <Button type="button" variant="link" onClick={() => setTableData((rows) => [...rows, { ...emptyRow }])} className="mt-2 font-semibold">+ Baris</Button>

            {/* Tanda tangan hanya untuk cetak. */}
            <div className="hidden print:grid grid-cols-2 gap-8 mt-8 text-center text-sm text-gray-600">
              <div>Dibuat<p className="mt-12 font-semibold">{header.namaPemohon}</p><p className="text-xs">{header.jabatan || (header.namaPemohon ? '' : 'Kepala Gudang')}</p></div>
              <div>Disetujui oleh<p className="mt-12 font-semibold">{isGudang ? 'PPIC' : penyetujuPermintaanPembelian(header.bagian)}</p></div>
            </div>
          </div>

          {identitasBelumLengkap && <Notice tone="error" title="Identitas belum lengkap" className="mb-3">Nama lengkap atau jabatan belum diisi. Hubungi Superadmin untuk melengkapi.</Notice>}
          {!preview && (pesan.length > 0 || Object.keys(rowErrors).length > 0) && (
            <div role="alert" className={FORM_ERROR}>
              {pesan.map((m) => <p key={m}>{m}</p>)}
              {Object.entries(rowErrors).map(([i, msg]) => <p key={i}>Baris {Number(i) + 1}: {msg}</p>)}
            </div>
          )}
          <div className={FORM_FOOTER}>
            {basePath === permintaan_pembelian_path && <Button type="button" variant="outline" onClick={() => void handleCetak()}>Cetak</Button>}
            <Button type="submit" disabled={identitasBelumLengkap}>Periksa</Button>
          </div>
        </fieldset>
      </form>

      {preview && (
        <PermintaanPembelianPreviewModal
          header={header}
          rows={tableData}
          isGudang={isGudang}
          confirmLabel={labelKonfirmasi}
          saving={saving}
          error={preview ? [...pesan, ...Object.entries(rowErrors).map(([i, msg]) => `Baris ${Number(i) + 1}: ${msg}`)] : undefined}
          onBack={() => setPreview(false)}
          onConfirm={() => void handleSubmit()}
        />
      )}
    </div>
  );
}
