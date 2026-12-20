'use client';

import { TABLE, THEAD, TH, TD_COMPACT, TD_EMPTY } from "@/shared/components/table-styles";
import { Button } from "@/components/ui/button";
import { useState } from 'react';
import { useDirty, useGuardedClose } from '@/shared/hooks/useUnsavedChanges';
import Modal from '@/shared/components/Modal';
import SelectField from '@/shared/components/SelectField';
import { importItems } from '@/domains/inventory/api';
import type { MasterDataImportRow } from '@/domains/inventory/components/data-barang/modals/ImportMasterData';

type Mapping = { category: string; unit: string; locationCode: string; supplier: string };
type Options = { suppliers: string[]; categories: string[]; units: string[]; locations: string[] };
type Props = { rows: MasterDataImportRow[]; options: Options; canSetSupplier?: boolean; onClose: () => void; onDone: (note: string) => void };

const FIELDS = [
  ['category', 'Kategori', 'categories'],
  ['unit', 'Satuan', 'units'],
  ['locationCode', 'Lokasi', 'locations'],
  ['supplier', 'Supplier', 'suppliers'],
] as const;
const PAGE = 50;
const selectClass = 'px-2 py-2 border border-gray-200 rounded-lg text-sm text-gray-700 bg-white';
// Kategori, satuan dan lokasi harus terisi. Supplier opsional: hanya pemetaan awal, keputusan pembelian selanjutnya di Purchasing.
const complete = (m: Mapping) => !!(m.category && m.unit && m.locationCode);

// Langkah kedua import barang: superadmin memetakan tiap barang ke supplier, kategori, satuan dan lokasi sebelum disimpan.
export default function ImportBarangMapping({ rows, options, canSetSupplier = true, onClose, onDone }: Props) {
  // Mengirim supplier butuh item.set-supplier (Purchasing/superadmin); tanpa izin itu kolomnya tidak ditampilkan
  const fields = FIELDS.filter(([key]) => key !== 'supplier' || canSetSupplier);
  // Isi awal dari Excel bila cocok dengan master (tanpa beda huruf besar/kecil); yang tidak cocok dikosongkan
  const match = (value: string, list: string[]) => list.find((o) => o.toLowerCase() === value.toLowerCase()) ?? '';
  const [maps, setMaps] = useState<Mapping[]>(() => rows.map((r) => ({
    category: match(r.category, options.categories),
    unit: match(r.unit, options.units),
    locationCode: match(r.locationCode, options.locations),
    supplier: canSetSupplier ? match(r.supplier, options.suppliers) : '',
  })));
  const { dirty } = useDirty(maps);
  const guardedClose = useGuardedClose(dirty, onClose);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulk, setBulk] = useState<Mapping>({ category: '', unit: '', locationCode: '', supplier: '' });
  const [search, setSearch] = useState('');
  const [onlyIncomplete, setOnlyIncomplete] = useState(false);
  const [page, setPage] = useState(0);
  const [active, setActive] = useState<number | null>(null); // baris yang sedang difokus, supaya posisi isian terlihat
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const q = search.trim().toLowerCase();
  const visible = rows.map((_, i) => i).filter((i) => (!q || `${rows[i].name} ${rows[i].code} ${rows[i].detail}`.toLowerCase().includes(q)) && (!onlyIncomplete || !complete(maps[i])));
  const pages = Math.max(1, Math.ceil(visible.length / PAGE));
  const shown = visible.slice(Math.min(page, pages - 1) * PAGE, Math.min(page, pages - 1) * PAGE + PAGE);
  const incomplete = maps.filter((m) => !complete(m)).length;
  const allVisibleSelected = visible.length > 0 && visible.every((i) => selected.has(i));

  const toggle = (i: number) => setSelected((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n; });
  const toggleVisible = () => setSelected(allVisibleSelected ? new Set() : new Set(visible));
  // Hanya kolom bulk yang diisi yang menimpa; yang kosong dibiarkan
  const apply = () => setMaps((prev) => prev.map((m, i) => (selected.has(i) ? { ...m, ...Object.fromEntries(Object.entries(bulk).filter(([, v]) => v)) } : m)));

  const setCell = (i: number, key: keyof Mapping, value: string) => setMaps((prev) => prev.map((m, j) => (j === i ? { ...m, [key]: value } : m)));
  // Ctrl+D: salin nilai sel di atasnya (baris sebelumnya pada daftar yang tampil), seperti isi-ke-bawah di spreadsheet
  const fillDown = (e: React.KeyboardEvent, pos: number, key: keyof Mapping) => {
    if (!(e.ctrlKey && e.key.toLowerCase() === 'd') || pos === 0) return;
    e.preventDefault();
    setCell(shown[pos], key, maps[shown[pos - 1]][key]);
  };

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      const res = await importItems({ defaults: {}, items: rows.map((r, i) => ({ ...r, ...maps[i] })) });
      onDone(`${res.created} barang ditambahkan${res.skipped.length ? `, ${res.skipped.length} dilewati karena sudah ada (${res.skipped.slice(0, 5).map((x) => x.code ?? x.name).join(', ')}${res.skipped.length > 5 ? ', ...' : ''})` : ''}.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menyimpan data.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={`Mapping barang (${rows.length})`}
      size="xl"
      onClose={() => { if (!saving) void guardedClose(); }}
      footer={
        <>
          <Button variant="outline" type="button" onClick={() => void guardedClose()} disabled={saving} className="font-medium">Batal</Button>
          <Button type="button" onClick={save} disabled={incomplete > 0 || saving} className="font-semibold">{saving ? 'Menyimpan...' : 'Simpan'}</Button>
        </>
      }
    >
      <p className="text-xs text-gray-500 -mt-3 mb-3">Isi tiap sel dengan dropdown (Tab pindah sel, ketik huruf untuk lompat ke opsi, Ctrl+D salin dari baris atas), atau centang beberapa barang lalu terapkan sekaligus. {incomplete} barang belum lengkap.</p>
        <div className="p-4 space-y-3 border-b border-gray-100">
          <div className="flex flex-wrap items-center gap-2">
            <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} placeholder="Cari nama atau kode" aria-label="Cari barang" className={`${selectClass} w-56`} />
            <label className="flex items-center gap-1.5 text-sm text-gray-600">
              <input type="checkbox" checked={onlyIncomplete} onChange={(e) => { setOnlyIncomplete(e.target.checked); setPage(0); }} /> Belum lengkap saja
            </label>
            <span className="text-xs text-gray-500 ml-auto">{selected.size} dipilih dari {visible.length} tampil</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {fields.map(([key, label, opt]) => (
              <SelectField key={key} aria-label={`${label} massal`} className="min-w-40" value={bulk[key]} onValueChange={(v) => setBulk((b) => ({ ...b, [key]: v }))}
                options={[{ value: '', label: `${label} (tidak diubah)` }, ...[...new Set(options[opt])].map((o) => ({ value: o, label: o }))]} />
            ))}
            <Button variant="secondary" type="button" onClick={apply} disabled={selected.size === 0} className="font-semibold bg-gray-800 text-white hover:bg-gray-700">Terapkan ke yang dipilih</Button>
          </div>
        </div>

        <div className="overflow-auto flex-1">
          <table className={`${TABLE} whitespace-nowrap`}>
            <thead className={`${THEAD} sticky top-0`}>
              <tr>
                <th className={TH}><input type="checkbox" aria-label="Pilih semua yang tampil" checked={allVisibleSelected} onChange={toggleVisible} /></th>
                <th className={TH}>Nama barang</th><th className={TH}>Kode bawaan</th><th className={TH}>Stok</th>
                {fields.map(([k, label]) => <th key={k} className={TH}>{k === 'supplier' ? 'Supplier (opsional)' : label}</th>)}
              </tr>
            </thead>
            <tbody>
              {shown.map((i, pos) => (
                <tr key={i} data-active={active === i} onFocus={() => setActive(i)} className={`${active === i ? 'bg-primary-tint' : ''} hover:bg-primary/5`}>
                  <td className={`${TD_COMPACT} border-l-4 ${active === i ? 'border-l-primary' : complete(maps[i]) ? 'border-l-transparent' : 'border-l-orange-300'}`}><input type="checkbox" aria-label={`Pilih ${rows[i].name}`} checked={selected.has(i)} onChange={() => toggle(i)} /></td>
                  <td className={TD_COMPACT}>{rows[i].name}</td>
                  <td className={TD_COMPACT}>{rows[i].code}</td>
                  <td className={TD_COMPACT}>{rows[i].stock}</td>
                  {fields.map(([k, label, opt]) => (
                    <td key={k} className="px-1 py-1">
                      <div onKeyDown={(e) => fillDown(e, pos, k)}>
                        <SelectField aria-label={`${label} ${rows[i].name}`} className="w-full min-w-32 text-xs" value={maps[i][k]} onValueChange={(v) => setCell(i, k, v)}
                          options={[{ value: '', label: '-' }, ...[...new Set(options[opt])].map((o) => ({ value: o, label: o }))]} />
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
              {shown.length === 0 && <tr><td colSpan={fields.length + 4} className={TD_EMPTY}>Tidak ada barang.</td></tr>}
            </tbody>
          </table>
        </div>

        {error && <p className="mx-4 mt-3 p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl">{error}</p>}
        <div className="flex items-center gap-2 pt-3 text-sm text-gray-600">
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" disabled={page <= 0} onClick={() => setPage(page - 1)}>Sebelumnya</Button>
            <span>{Math.min(page, pages - 1) + 1} / {pages}</span>
            <Button type="button" variant="outline" size="sm" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>Berikutnya</Button>
          </div>
        </div>
    </Modal>
  );
}
