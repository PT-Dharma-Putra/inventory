"use client";

import { Button, buttonVariants } from '@/components/ui/button';
import { useRef, useEffect, useState } from 'react';
import { useDirty, useUnsavedChanges } from '@/shared/hooks/useUnsavedChanges';
import { useCan } from '@/domains/auth/user-context';
import NoPermission from './NoPermission';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { spk_internal_path } from '@/domains/ppic/data/spk-internal';
import { createSpkInternal, listTrackingPic } from '@/domains/ppic/api';
import { useSpkSearch } from '@/domains/ppic/use-spk-search';
import { useItemSearch } from '@/domains/inventory/use-item-search';
import type { ItemListRow } from '@/domains/inventory/types';
import { ApiError } from '@/shared/lib/api-client';
import { useApiData } from '@/shared/lib/use-api-data';
import { INTEGER_INPUT, digitsOnly } from '@/shared/lib/input';
import SearchableSelect from '@/shared/components/SearchableSelect';
import SelectField from '@/shared/components/SelectField';
import DatePicker from '@/shared/components/DatePicker';
import Modal from '@/shared/components/Modal';
import { PreviewFields, PreviewSection } from '@/shared/components/PreviewSummary';
import { formatDate } from '@/shared/lib/format-date';
import { FIELD_GRID, FORM_ERROR, FORM_FOOTER, INPUT, LABEL, LINE_CELL, LINE_INPUT, LINE_TABLE, LINE_TD, LINE_TD_READONLY, LINE_TH, LINE_THEAD, LINE_WRAP, TEXTAREA } from '@/shared/components/form-styles';
import PageTitle from '@/shared/components/PageTitle';

type BarangRow = { id: number; itemId?: number; kodeSku: string; namaBarang: string; totalQty: string; alokasiSpkKlien: string; alokasiStokBebas: string };
type Line = { itemId: number; totalQty: number; alokasiSpkKlien: number; alokasiStokBebas: number };

const JUMLAH_BARIS_AWAL = 4;

// Baru 'STOCK'; pilihan lain menyusul setelah dikonfirmasi (belum ada daftar dari API)
const TUJUAN_PRODUKSI = ['STOCK'];
const opsi = (daftar: string[]) => daftar.map((v) => ({ value: v, label: v }));

const emptyForm = { tanggalTerbit: '', tujuanProduksi: '', spkKlienInduk: '', penanggungJawab: '', targetSelesai: '', catatan: '' };
const createRow = (id: number): BarangRow => ({ id, kodeSku: '', namaBarang: '', totalQty: '', alokasiSpkKlien: '', alokasiStokBebas: '' });
const KOLOM_ANGKA = ['totalQty', 'alokasiSpkKlien', 'alokasiStokBebas'] as const;

export default function BuatSpkInternalPPIC() {
  const canCreate = useCan('spk-internal.create');
  const router = useRouter();
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  // SPK internal langsung terbit dengan nomor dari server dan tidak bisa diedit, jadi disimpan lewat preview.
  const [lines, setLines] = useState<Line[] | null>(null);
  const spkKlien = useSpkSearch(form.spkKlienInduk);
  const { data: picList } = useApiData(() => listTrackingPic(), 'pic', 'Gagal memuat daftar penanggung jawab.');
  // Barang dicari di server menurut yang diketik; barang yang sudah dipilih disimpan di sini agar tetap muncul.
  const { items, onSearch: searchItems, error: itemError } = useItemSearch();
  const [dipilih, setDipilih] = useState<Record<number, ItemListRow>>({});
  const [rows, setRows] = useState<BarangRow[]>(() => Array.from({ length: JUMLAH_BARIS_AWAL }, (_, i) => createRow(i + 1)));
  const { dirty, markSaved } = useDirty({ form, rows });
  useUnsavedChanges(dirty);
  const tbodyRef = useRef<HTMLTableSectionElement>(null);
  const fokusSetelahTambah = useRef(false);

  const setField = (field: keyof typeof emptyForm, value: string) => setForm((prev) => ({ ...prev, [field]: value }));
  const patchRow = (id: number, patch: Partial<BarangRow>) => setRows((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row)));

  const pilihBarang = (id: number, itemId: string) => {
    const item = [...items, ...Object.values(dipilih)].find((it) => String(it.id) === itemId);
    if (!item) return;
    setDipilih((prev) => ({ ...prev, [item.id]: item }));
    patchRow(id, { itemId: item.id, kodeSku: item.code ?? '', namaBarang: item.name });
  };
  const opsiBarang = () => {
    const semua = new Map<number, ItemListRow>([...Object.values(dipilih), ...items].map((it) => [it.id, it]));
    return [...semua.values()].map((it) => ({ value: String(it.id), label: it.code ?? it.name, description: it.code ? it.name : undefined }));
  };

  const fokus = (index: number, selector: string) => tbodyRef.current?.querySelectorAll('tr')[index]?.querySelector<HTMLInputElement>(selector)?.focus();
  useEffect(() => {
    if (!fokusSetelahTambah.current) return;
    fokusSetelahTambah.current = false;
    fokus(rows.length - 1, "input[role='combobox']");
  }, [rows.length]);

  const tambahBaris = () => setRows((prev) => [...prev, createRow(prev.reduce((max, row) => Math.max(max, row.id), 0) + 1)]);
  const hapusBaris = (id: number) => setRows((prev) => prev.filter((row) => row.id !== id));

  // Enter di kolom angka pindah ke kolom angka berikutnya; di kolom terakhir pindah ke barang baris berikutnya (baris baru bila sudah terakhir).
  const enterAngka = (index: number, kolom: number) => {
    if (kolom < KOLOM_ANGKA.length - 1) return fokus(index, `input[data-kolom='${kolom + 1}']`);
    if (index < rows.length - 1) return fokus(index + 1, "input[role='combobox']");
    fokusSetelahTambah.current = true;
    tambahBaris();
  };

  // Periksa: validasi, lalu tampilkan preview. Tidak ada yang dibuat sebelum dikonfirmasi.
  const handlePeriksa = (e: React.FormEvent) => {
    e.preventDefault();
    const { tanggalTerbit, tujuanProduksi, spkKlienInduk, penanggungJawab, targetSelesai } = form;
    if (!tanggalTerbit || !tujuanProduksi || !spkKlienInduk || !penanggungJawab || !targetSelesai) {
      setFormError('Tanggal Terbit, Target Selesai, Tujuan Produksi, SPK Klien Induk, dan Penanggung Jawab wajib diisi.');
      return;
    }
    if (targetSelesai < tanggalTerbit) {
      setFormError('Target Selesai tidak boleh sebelum Tanggal Terbit.');
      return;
    }
    const filled = rows.filter((row) => row.itemId !== undefined || [row.totalQty, row.alokasiSpkKlien, row.alokasiStokBebas].some((v) => v.trim() !== ''));
    if (filled.length === 0) {
      setFormError('Isi minimal satu barang.');
      return;
    }
    const hasil: Line[] = [];
    for (const row of filled) {
      if (row.itemId === undefined) {
        setFormError('Pilih barang dari daftar untuk setiap baris yang diisi.');
        return;
      }
      const [total, klien, bebas] = [row.totalQty, row.alokasiSpkKlien, row.alokasiStokBebas].map(Number);
      if (![total, klien, bebas].every((n) => Number.isInteger(n) && n >= 0) || total <= 0) {
        setFormError(`Total Qty, Alokasi SPK Klien, dan Alokasi Stok Bebas untuk ${row.kodeSku} wajib angka bulat (Total Qty lebih dari 0).`);
        return;
      }
      if (klien + bebas !== total) {
        setFormError(`Alokasi SPK Klien + Alokasi Stok Bebas harus sama dengan Total Qty (${row.kodeSku}).`);
        return;
      }
      hasil.push({ itemId: row.itemId, totalQty: total, alokasiSpkKlien: klien, alokasiStokBebas: bebas });
    }
    setFormError('');
    setLines(hasil);
  };

  const handleSimpan = async () => {
    if (!lines || saving) return;
    const { tanggalTerbit, tujuanProduksi, spkKlienInduk, penanggungJawab, targetSelesai, catatan } = form;
    setSaving(true);
    setFormError('');
    try {
      await createSpkInternal({ tanggalTerbit, tujuanProduksi, spkKlienInduk, penanggungJawab, targetSelesai, catatan: catatan.trim() || undefined, lines });
      markSaved();
      router.replace(spk_internal_path);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Gagal menyimpan SPK Internal.');
      setLines(null);
      setSaving(false);
    }
  };

  if (!canCreate) return <NoPermission action="membuat SPK Internal" />;

  const pesan = formError || itemError;
  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
      <div className="flex items-center gap-3 mb-6">
        <Link href={spk_internal_path} aria-label="Kembali ke SPK Internal & Mutasi Stok" className="text-gray-800 hover:opacity-70 transition-opacity">
          <ArrowLeft className="w-5 h-5" strokeWidth={2.5} />
        </Link>
        <PageTitle title="Buat SPK internal" />
      </div>

      <form noValidate onSubmit={handlePeriksa} className="bg-white">
        <fieldset disabled={saving} className="min-w-0 border-0 p-0 m-0">
          <p className="mb-4 text-sm text-gray-500">No. SPK Internal dibuat otomatis saat disimpan.</p>
          <div className={FIELD_GRID}>
            <div>
              <p className={LABEL}>Penanggung Jawab</p>
              <SelectField aria-label="Penanggung Jawab" value={form.penanggungJawab} onValueChange={(v) => setField('penanggungJawab', v)} placeholder="Pilih Penanggung Jawab" options={opsi((picList ?? []).map((p) => p.nama))} className="w-full" />
            </div>
            <div>
              <label htmlFor="spk-internal-terbit" className={LABEL}>Tanggal Terbit</label>
              <DatePicker id="spk-internal-terbit" aria-label="Tanggal Terbit" value={form.tanggalTerbit} onChange={(v) => setField('tanggalTerbit', v)} className="h-10 w-full" />
            </div>
            <div>
              <label htmlFor="spk-internal-target" className={LABEL}>Target Selesai</label>
              <DatePicker id="spk-internal-target" aria-label="Target Selesai" value={form.targetSelesai} min={form.tanggalTerbit || undefined} onChange={(v) => setField('targetSelesai', v)} className="h-10 w-full" />
            </div>
            <div>
              <p className={LABEL}>Tujuan Produksi</p>
              <SelectField aria-label="Tujuan Produksi" value={form.tujuanProduksi} onValueChange={(v) => setField('tujuanProduksi', v)} placeholder="Pilih Tujuan Produksi" options={opsi(TUJUAN_PRODUKSI)} className="w-full" />
            </div>
            <div>
              <p className={LABEL}>SPK Klien Induk</p>
              <SearchableSelect
                value={form.spkKlienInduk}
                onChange={(v) => setField('spkKlienInduk', v)}
                onSearch={spkKlien.onSearch}
                options={spkKlien.options.map((t) => ({ value: t.noSpk, label: t.noSpk }))}
                placeholder="Pilih SPK Klien Induk"
                aria-label="SPK Klien Induk"
                className={INPUT}
              />
            </div>
          </div>

          <h2 className="mt-8 text-base font-semibold text-gray-900">Tabel barang</h2>
          <div className={LINE_WRAP}>
            <table className={LINE_TABLE}>
              <thead className={LINE_THEAD}>
                <tr>
                  <th scope="col" className={`${LINE_TH} w-10`}>No</th>
                  <th scope="col" className={`${LINE_TH} min-w-48`}>Kode SKU</th>
                  <th scope="col" className={`${LINE_TH} min-w-64`}>Nama Barang &amp; Spesifikasi</th>
                  <th scope="col" className={`${LINE_TH} w-32 text-right`}>Total Qty</th>
                  <th scope="col" className={`${LINE_TH} w-32 text-right`}>Alokasi SPK Klien</th>
                  <th scope="col" className={`${LINE_TH} w-32 text-right`}>Alokasi Stok Bebas</th>
                  <th scope="col" className={`${LINE_TH} w-10`}><span className="sr-only">Hapus</span></th>
                </tr>
              </thead>
              <tbody ref={tbodyRef}>
                {rows.map((row, index) => {
                  const nomor = index + 1;
                  const label = ['Total qty diproduksi', 'Alokasi SPK klien', 'Alokasi stok bebas'];
                  return (
                    <tr key={row.id}>
                      <td className={`${LINE_TD_READONLY} text-center`}>{nomor}</td>
                      <td className={LINE_TD}>
                        <SearchableSelect
                          value={row.itemId === undefined ? '' : String(row.itemId)}
                          onChange={(v) => pilihBarang(row.id, v)}
                          onSearch={searchItems}
                          options={opsiBarang()}
                          placeholder="Pilih kode SKU"
                          emptyText="Barang tidak ditemukan"
                          aria-label={`Kode SKU baris ${nomor}`}
                          onPicked={() => fokus(index, "input[data-kolom='0']")}
                          className={LINE_INPUT}
                        />
                      </td>
                      <td className={LINE_TD_READONLY}>{row.namaBarang}</td>
                      {KOLOM_ANGKA.map((kolom, k) => (
                        <td key={kolom} className={LINE_TD}>
                          <input
                            {...INTEGER_INPUT}
                            maxLength={9}
                            data-kolom={k}
                            value={row[kolom]}
                            onChange={(e) => patchRow(row.id, { [kolom]: digitsOnly(e.target.value) })}
                            onKeyDown={(e) => {
                              if (e.key !== 'Enter') return;
                              e.preventDefault();
                              enterAngka(index, k);
                            }}
                            aria-label={`${label[k]} baris ${nomor}`}
                            className={`${LINE_INPUT} text-right`}
                          />
                        </td>
                      ))}
                      <td className={`${LINE_CELL} text-center`}>
                        <button type="button" onClick={() => hapusBaris(row.id)} aria-label={`Hapus baris ${nomor}`} title="Hapus baris" className="inline-flex h-9 w-full items-center justify-center text-gray-400 hover:text-red-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={7} className={`${LINE_TD} px-6 py-8 text-center text-gray-400 italic`}>
                      Belum ada barang. Klik Tambah Baris untuk menambah.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <Button type="button" variant="ghost" onClick={tambahBaris} className="mt-2 gap-1.5 text-primary hover:text-primary/90">
            <Plus className="w-4 h-4" />
            Tambah Baris
          </Button>

          <div className="mt-6 max-w-4xl">
            <label htmlFor="spk-internal-catatan" className={LABEL}>Catatan</label>
            <textarea id="spk-internal-catatan" rows={4} value={form.catatan} maxLength={500} onChange={(e) => setField('catatan', e.target.value)} className={`${TEXTAREA} resize-y`} />
          </div>

          {pesan && <p role="alert" className={`mt-6 ${FORM_ERROR}`}>{pesan}</p>}

          <div className={`mt-6 ${FORM_FOOTER}`}>
            <Link href={spk_internal_path} className={buttonVariants({ variant: 'outline' })}>Batal</Link>
            <Button type="submit">Periksa</Button>
          </div>
        </fieldset>
      </form>

      {lines && (
        <Modal
          title="Periksa SPK internal"
          size="xl"
          onClose={() => { if (!saving) setLines(null); }}
          footer={
            <>
              <Button type="button" variant="outline" onClick={() => setLines(null)} disabled={saving}>Kembali edit</Button>
              <Button type="button" onClick={() => void handleSimpan()} disabled={saving}>{saving ? 'Menyimpan...' : 'Konfirmasi simpan'}</Button>
            </>
          }
        >
          <div className="flex flex-col gap-5 lg:h-[60vh] lg:flex-row lg:gap-6">
            <aside className="w-full shrink-0 self-start rounded-lg border border-gray-200 bg-gray-50/60 p-4 lg:max-h-full lg:w-80 lg:self-stretch lg:overflow-y-auto">
              <p className="mb-3 text-sm text-gray-500">SPK internal langsung terbit setelah disimpan. Periksa data di bawah sebelum dikonfirmasi.</p>
              <PreviewFields columns={1} items={[
                { label: 'Penanggung jawab', value: form.penanggungJawab || '-' },
                { label: 'Tanggal terbit', value: formatDate(form.tanggalTerbit) || '-' },
                { label: 'Target selesai', value: formatDate(form.targetSelesai) || '-' },
                { label: 'Tujuan produksi', value: form.tujuanProduksi || '-' },
                { label: 'SPK klien induk', value: form.spkKlienInduk || '-' },
                { label: 'Catatan', value: form.catatan.trim() || '-', full: true },
              ]} />
            </aside>
            <div className="flex min-w-0 flex-1 flex-col">
              <PreviewSection title="Barang" count={lines.length}>
                <div className="max-h-[50vh] overflow-auto rounded-lg border border-gray-200 lg:max-h-[calc(60vh-2.5rem)]">
                  <table className={LINE_TABLE}>
                    <thead className={LINE_THEAD}>
                      <tr>{['No', 'Kode SKU', 'Nama Barang', 'Total Qty', 'Alokasi SPK Klien', 'Alokasi Stok Bebas'].map((h) => <th key={h} scope="col" className={LINE_TH}>{h}</th>)}</tr>
                    </thead>
                    <tbody>
                      {lines.map((l, i) => {
                        const it = dipilih[l.itemId];
                        return (
                          <tr key={l.itemId}>
                            <td className={LINE_TD}>{i + 1}</td>
                            <td className={LINE_TD}>{it?.code ?? '-'}</td>
                            <td className={LINE_TD}>{it?.name}</td>
                            <td className={`${LINE_TD} text-right`}>{l.totalQty}</td>
                            <td className={`${LINE_TD} text-right`}>{l.alokasiSpkKlien}</td>
                            <td className={`${LINE_TD} text-right`}>{l.alokasiStokBebas}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot className="sticky bottom-0 z-10 bg-gray-100 font-semibold text-gray-900">
                      <tr>
                        <td colSpan={3} className={LINE_TD}>Total</td>
                        <td className={`${LINE_TD} text-right`}>{lines.reduce((n, l) => n + l.totalQty, 0)}</td>
                        <td className={`${LINE_TD} text-right`}>{lines.reduce((n, l) => n + l.alokasiSpkKlien, 0)}</td>
                        <td className={`${LINE_TD} text-right`}>{lines.reduce((n, l) => n + l.alokasiStokBebas, 0)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </PreviewSection>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
