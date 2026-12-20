"use client";

import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Trash2 } from 'lucide-react';
import SearchableSelect from '@/shared/components/SearchableSelect';
import { INTEGER_INPUT, digitsOnly } from '@/shared/lib/input';
import { LINE_CELL, LINE_INPUT, LINE_TABLE, LINE_TD, LINE_TD_READONLY, LINE_TH, LINE_THEAD, LINE_WRAP } from '@/shared/components/form-styles';
import type { useItemSearch } from '@/domains/inventory/use-item-search';
import type { ItemListRow } from '@/domains/inventory/types';

export const emptyRow = { itemId: undefined as number | undefined, stok: null as number | null, tanggal: '', supplier: '', keterangan: '', dikirimTanggal: '', namaBarang: '', qty: '', satuan: '', kategori: '', proyek: '', client: '', noSpk: '' };
export type Row = typeof emptyRow;
type Opsi = { value: string; label: string };

// Barang Gudang yang belum ada di master (tanpa itemId) wajib punya kategori: kode barang dibuat darinya.
export const perluKategori = (r: Row, gudang: boolean) => gudang && r.itemId === undefined;
export const barisTerisi = (r: Row) => [r.namaBarang, r.qty, r.satuan, r.proyek, r.tanggal, r.supplier, r.keterangan, r.dikirimTanggal].some(Boolean);
export const qtyTidakValid = (r: Row) => barisTerisi(r) && !(Number(r.qty) >= 1);

type Props = {
  rows: Row[];
  isGudang: boolean;
  itemSearch: ReturnType<typeof useItemSearch>;
  patchRow: (index: number, patch: Partial<Row>) => void;
  changeRow: (index: number, field: keyof Row, value: string) => void;
  pickItem: (index: number, item: ItemListRow) => void;
  tambahBaris: () => void;
  hapusBaris: (index: number) => void;
  dicoba: boolean;
  namaKategori: string[];
  namaSatuan: (terpilih: string) => string[];
  pilihanProyek: Opsi[];
  pilihanSpk: (row: Row) => Opsi[];
  detailSpk: (noSpk: string) => string;
  proyekLoading: boolean;
  proyekError: string;
};

// Tabel barang permintaan. Alur papan ketik seperti barang keluar: ketik nama, panah + Enter memilih,
// fokus pindah ke Jumlah; Enter di Jumlah pindah ke Nama barang baris berikutnya (baris baru bila sudah terakhir).
export default function PermintaanPembelianBarisTable({ rows, isGudang, itemSearch, patchRow, changeRow, pickItem, tambahBaris, hapusBaris, dicoba, namaKategori, namaSatuan, pilihanProyek, pilihanSpk, detailSpk, proyekLoading, proyekError }: Props) {
  const tbodyRef = useRef<HTMLTableSectionElement>(null);
  const fokusSetelahTambah = useRef(false);
  const fokus = (i: number, label: 'Nama barang' | 'Jumlah') =>
    tbodyRef.current?.querySelectorAll('tr')[i]?.querySelector<HTMLInputElement>(`input[aria-label^='${label}']`)?.focus();

  // Baris yang baru ditambah lewat Enter langsung menerima fokus.
  useEffect(() => {
    if (!fokusSetelahTambah.current) return;
    fokusSetelahTambah.current = false;
    fokus(rows.length - 1, 'Nama barang');
  }, [rows.length]);

  const enterDiQty = (i: number) => {
    if (i < rows.length - 1) return fokus(i + 1, 'Nama barang');
    fokusSetelahTambah.current = true;
    tambahBaris();
  };

  return (
    <div className={LINE_WRAP}>
      <table className={LINE_TABLE}>
        <thead className={LINE_THEAD}>
          <tr>
            <th scope="col" className={`${LINE_TH} w-10`}>No</th>
            <th scope="col" className={`${LINE_TH} min-w-64`}>Nama barang</th>
            <th scope="col" className={`${LINE_TH} w-20 text-right`}>Stok</th>
            <th scope="col" className={`${LINE_TH} w-28 text-right`}>Jumlah</th>
            <th scope="col" className={`${LINE_TH} w-24`}>Satuan</th>
            {isGudang && <th scope="col" className={`${LINE_TH} min-w-36`}>Kategori</th>}
            <th scope="col" className={`${LINE_TH} min-w-44`}>Proyek</th>
            <th scope="col" className={`${LINE_TH} min-w-44`}>No. SPK</th>
            <th scope="col" className={`${LINE_TH} min-w-44`}>Keterangan</th>
            <th scope="col" className={`${LINE_TH} w-10`}><span className="sr-only">Hapus</span></th>
          </tr>
        </thead>
        <tbody ref={tbodyRef}>
          {rows.map((row, i) => {
            const n = i + 1;
            const dariMaster = row.itemId !== undefined;
            const qtyError = dicoba && qtyTidakValid(row);
            return (
              <tr key={i}>
                <td className={`${LINE_TD_READONLY} text-center`}>{n}</td>
                <td className={LINE_TD}>
                  <NamaBarangInput
                    label={`Nama barang baris ${n}`}
                    value={row.namaBarang}
                    invalid={dicoba && barisTerisi(row) && !row.namaBarang.trim()}
                    itemSearch={itemSearch}
                    onChange={(v) => changeRow(i, 'namaBarang', v)}
                    onPick={(item) => { pickItem(i, item); fokus(i, 'Jumlah'); }}
                    onFree={() => fokus(i, 'Jumlah')}
                  />
                </td>
                <td className={`${LINE_TD_READONLY} text-right tabular-nums`}>{row.stok ?? '-'}</td>
                <td className={LINE_TD}>
                  <input
                    aria-label={`Jumlah baris ${n}`}
                    aria-invalid={qtyError || undefined}
                    {...INTEGER_INPUT}
                    maxLength={9}
                    value={row.qty}
                    placeholder="0"
                    onChange={(e) => changeRow(i, 'qty', digitsOnly(e.target.value))}
                    onKeyDown={(e) => {
                      if (e.key !== 'Enter') return;
                      e.preventDefault();
                      enterDiQty(i);
                    }}
                    className={`${LINE_INPUT} text-right aria-invalid:border-red-400 aria-invalid:bg-red-50`}
                  />
                </td>
                {/* Satuan dan kategori ikut master barang; kontrol isian hanya untuk barang yang belum punya. */}
                <td className={row.satuan && dariMaster ? LINE_TD_READONLY : LINE_TD}>
                  {dariMaster && row.satuan ? row.satuan : isGudang && !dariMaster ? (
                    <SearchableSelect aria-label={`Satuan baris ${n}`} value={row.satuan} onChange={(v) => patchRow(i, { satuan: v })} options={namaSatuan(row.satuan).map((s) => ({ value: s, label: s }))} placeholder="Pilih satuan" className={LINE_INPUT} />
                  ) : (
                    <input aria-label={`Satuan baris ${n}`} type="text" value={row.satuan} maxLength={50} placeholder="Satuan" onChange={(e) => changeRow(i, 'satuan', e.target.value)} className={LINE_INPUT} />
                  )}
                </td>
                {isGudang && (
                  <td className={dariMaster ? LINE_TD_READONLY : LINE_TD}>
                    {dariMaster ? (row.kategori || '-') : (
                      <SearchableSelect aria-label={`Kategori baris ${n}`} value={row.kategori} onChange={(v) => patchRow(i, { kategori: v })} options={namaKategori.map((k) => ({ value: k, label: k }))} placeholder="Pilih kategori" className={LINE_INPUT} />
                    )}
                  </td>
                )}
                <td className={LINE_TD}>
                  <SearchableSelect
                    aria-label={`Proyek baris ${n}`}
                    value={row.proyek}
                    onChange={(value) => patchRow(i, { proyek: value, ...(value !== row.proyek ? { noSpk: '' } : {}) })}
                    options={row.proyek && !pilihanProyek.some((o) => o.value === row.proyek) ? [{ value: row.proyek, label: row.proyek }, ...pilihanProyek] : pilihanProyek}
                    placeholder="Pilih proyek"
                    pending={proyekLoading}
                    emptyText={proyekError || 'Belum ada proyek tersedia.'}
                    className={LINE_INPUT}
                  />
                </td>
                <td className={LINE_TD}>
                  <SearchableSelect
                    aria-label={`No. SPK baris ${n}`}
                    value={row.noSpk}
                    onChange={(value) => patchRow(i, { noSpk: value })}
                    options={pilihanSpk(row)}
                    placeholder={row.proyek ? 'Pilih SPK' : 'Pilih proyek dulu'}
                    pending={proyekLoading}
                    emptyText={proyekError || 'Belum ada SPK untuk proyek ini.'}
                    className={LINE_INPUT}
                  />
                  {detailSpk(row.noSpk) && <p className="mt-1 text-xs text-gray-500">{detailSpk(row.noSpk)}</p>}
                </td>
                <td className={LINE_TD}>
                  <input aria-label={`Keterangan baris ${n}`} type="text" value={row.keterangan} maxLength={500} onChange={(e) => changeRow(i, 'keterangan', e.target.value)} className={LINE_INPUT} />
                </td>
                <td className={`${LINE_CELL} text-center`}>
                  <button type="button" aria-label={`Hapus baris ${n}`} title="Hapus baris" onClick={() => hapusBaris(i)} className="inline-flex h-9 w-full items-center justify-center text-gray-400 hover:text-red-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// Nama bebas (barang baru Gudang) atau pilihan dari master. Panah naik/turun memilih, Enter memakai pilihan
// itu; Enter tanpa pilihan panah memakai teks yang diketik. Daftar position:fixed agar tidak terpotong tabel.
function NamaBarangInput({ label, value, invalid, itemSearch, onChange, onPick, onFree }: {
  label: string;
  value: string;
  invalid: boolean;
  itemSearch: ReturnType<typeof useItemSearch>;
  onChange: (value: string) => void;
  onPick: (item: ItemListRow) => void;
  onFree: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [pos, setPos] = useState({ top: 0, left: 0, width: 0 });
  const { items, pending, onSearch } = itemSearch;
  const listId = useId();

  const buka = (el: HTMLInputElement) => {
    const rect = el.getBoundingClientRect();
    setPos({ top: rect.bottom + 2, left: rect.left, width: Math.max(rect.width, 280) });
    setOpen(true);
  };

  // The fixed list would drift away from its input when the page scrolls.
  useEffect(() => {
    if (!open) return;
    const tutup = () => setOpen(false);
    document.addEventListener('scroll', tutup, true);
    window.addEventListener('resize', tutup);
    return () => {
      document.removeEventListener('scroll', tutup, true);
      window.removeEventListener('resize', tutup);
    };
  }, [open]);

  const pilih = (item: ItemListRow) => {
    setOpen(false);
    setActive(-1);
    onPick(item);
  };

  return (
    <>
      <input
        aria-label={label}
        aria-invalid={invalid || undefined}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        type="text"
        value={value}
        maxLength={191}
        placeholder="Ketik nama barang..."
        autoComplete="off"
        onFocus={(e) => { buka(e.currentTarget); setActive(-1); onSearch(value); }}
        onBlur={() => setOpen(false)}
        onChange={(e) => { buka(e.currentTarget); setActive(-1); onChange(e.target.value); onSearch(e.target.value); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (!open) return buka(e.currentTarget);
            setActive((a) => (e.key === 'ArrowDown' ? Math.min(a + 1, items.length - 1) : Math.max(a - 1, 0)));
          } else if (e.key === 'Enter') {
            e.preventDefault();
            if (open && active >= 0) {
              // Hasil pencarian belum terbaru: jangan memilih barang yang salah.
              if (!pending && items[active]) pilih(items[active]);
              return;
            }
            setOpen(false);
            onFree();
          } else if (e.key === 'Escape' && open) {
            e.preventDefault();
            e.stopPropagation();
            setOpen(false);
          }
        }}
        className={`${LINE_INPUT} aria-invalid:border-red-400 aria-invalid:bg-red-50`}
      />
      {open && typeof document !== 'undefined' && createPortal(
        <ul id={listId} role="listbox" aria-label={`Pilihan ${label}`} style={{ position: 'fixed', top: pos.top, left: pos.left, width: pos.width }}
          onMouseDown={(e) => e.preventDefault()}
          className="z-[60] max-h-56 overflow-y-auto rounded-lg border border-gray-300 bg-white py-1 shadow-lg">
          {pending && <li className="px-3 py-2 text-sm italic text-gray-400">Memuat...</li>}
          {!pending && items.length === 0 && <li className="px-3 py-2 text-sm italic text-gray-400">Barang tidak ditemukan. Teks yang diketik dipakai sebagai barang baru.</li>}
          {!pending && items.map((item, idx) => (
            <li key={item.id} role="option" aria-selected={idx === active} onMouseEnter={() => setActive(idx)} onClick={() => pilih(item)}
              className={`cursor-pointer px-3 py-2 text-sm ${idx === active ? 'bg-gray-200' : ''}`}>
              <span className="block font-medium text-gray-800">{item.name}</span>
              <span className="block text-xs text-gray-500">{item.code} · {item.unit}</span>
            </li>
          ))}
        </ul>,
        document.body,
      )}
    </>
  );
}
