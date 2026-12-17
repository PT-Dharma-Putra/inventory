"use client";

import { useCan } from '@/domains/auth/user-context';
import { useState } from 'react';
import { Search, Plus, Filter, Printer, X, FileUp } from 'lucide-react';
import { createInboundScanBatch, type InboundScanBatchInput, getItem, listInbound } from '@/domains/inventory/api';
import type { InboundRow } from '@/domains/inventory/types';
import { toDateRange } from '@/domains/inventory/date';
import { downloadCsv } from '@/shared/lib/csv';
import { useApiData } from '@/shared/lib/use-api-data';
import { fetchAllPagesResult } from '@/shared/lib/fetch-all';
import ScrollableTable, { STICKY_HEAD_CLASS } from '@/shared/components/ScrollableTable';
import TableFooter from '@/shared/components/TableFooter';
import SortableTh, { useSort } from '@/shared/components/SortableTh';
import { useDebouncedValue } from '@/shared/lib/use-debounced-value';
import { useSelection } from '@/shared/lib/use-selection';
import DateFilter from '@/shared/components/DateFilter';
import SelectionBanner from '@/shared/components/SelectionBanner';
import SelectAllCheckbox from '@/shared/components/SelectAllCheckbox';
import { BadgeDibatalkan } from './BatalkanTransaksi';
import FormBarangMasukModal from './barang-masuk/FormBarangMasukModal';
import { cetakFormulir, dokumenFormulir, lembarFormulir, lembarPerHalaman, tabelMaterial, type KopFormulir } from '@/domains/inventory/print-formulir';
import { escapeHtml } from '@/shared/lib/escape-html';
import { formatDate } from '@/shared/lib/format-date';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { TABLE, TD, TD_EMPTY, TH, THEAD, TR } from '@/shared/components/table-styles';

// Nama supplier, atau nama klien bila barang masuk dari klien.
const namaSupplier = (r: InboundRow, kosong = '-') => r.supplierName ?? r.clientName ?? kosong;


// ---------- Cetak dokumen barang masuk ----------
type BarisCetak = { name: string; code: string | null | undefined; unit?: string; qty: number };
type DataCetakMasuk = { tanggal: string; supplier: string; baris: BarisCetak[] };

const FORMAT_DOKUMEN: KopFormulir = {
  judul: "SK PENERIMAAN BARANG",
  kode: "PPIC",
  nomor: "011",
  revisi: "00",
  terbit: "08/25",
  divisi: "DPSA",
};

function buatDokumenBarangMasuk(data: DataCetakMasuk): string {
  const halaman = lembarPerHalaman(data.baris, (isi, h) =>
    lembarFormulir(FORMAT_DOKUMEN, {
      halaman: h,
      informasi: `<table class="informasi">
        <colgroup><col style="width:18%" /><col style="width:2%" /><col style="width:80%" /></colgroup>
        <tbody>
          <tr><td class="label">SUPPLIER</td><td>:</td><td>${escapeHtml(data.supplier)}</td></tr>
          <tr><td class="label">TGL KEDATANGAN</td><td>:</td><td>${escapeHtml(formatDate(data.tanggal))}</td></tr>
        </tbody>
      </table>`,
      material: tabelMaterial(
        [8, 36, 10, 14, 14, 18],
        isi
          .map((b, rowIndex) => `<tr>
        <td class="tengah">${h.awal + rowIndex + 1}</td>
        <td>${escapeHtml(b.name)}</td>
        <td class="tengah">${escapeHtml(b.unit)}</td>
        <td class="tengah"></td>
        <td class="tengah">${escapeHtml(b.qty)}</td>
        <td></td>
      </tr>`)
          .join(""),
      ),
      keterangan: "Ket : Rangkap 3 (untuk Gudang, PPIC & Keuangan)",
      tandaTangan: ["PENERIMA", "GUDANG", "PPIC", "KEUANGAN"],
    }),
  );
  return dokumenFormulir(`${FORMAT_DOKUMEN.judul} - ${data.supplier}`, halaman);
}

// Satu formulir per baris; satuan diambil dari data barang.
async function cetakBarangMasuk(rows: InboundRow[]): Promise<void> {
  const itemIds = [...new Set(rows.map((r) => r.itemId))];
  const materials = await Promise.all(itemIds.map((id) => getItem(id)));
  const units = new Map(materials.map((m) => [m.id, m.unit]));
  await cetakFormulir(
    rows.map((r) =>
      buatDokumenBarangMasuk({
        tanggal: r.date,
        supplier: namaSupplier(r),
        baris: [{ name: r.itemName, code: r.itemCode, unit: units.get(r.itemId), qty: r.qtyArrived }],
      }),
    ),
    "barang masuk",
  );
}

export default function BarangMasukGudang() {
  const canCreate = useCan('inbound.create');
  const { sort, toggle, params: sortParams } = useSort();
  const [showFilter, setShowFilter] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearch = useDebouncedValue(searchQuery);
  const [filterDay, setFilterDay] = useState("");
  const [filterMonth, setFilterMonth] = useState("");
  const [filterYear, setFilterYear] = useState("");
  const jumlahFilterAktif = [filterDay, filterMonth, filterYear].filter(Boolean).length;

  const [isModalOpen, setIsModalOpen] = useState(false);

  const [printing, setPrinting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");

  const dateRange = toDateRange(filterDay, filterMonth, filterYear);

  const filterKey = JSON.stringify([debouncedSearch, filterDay, filterMonth, filterYear, sortParams]);
  // Pilihan bertahan lintas pencarian/filter/urutan; hilang saat layar ditutup.
  const selection = useSelection<InboundRow>();
  const { data: result, loading, error, reload } = useApiData(
    () => fetchAllPagesResult((page, pageSize) => listInbound({ page, pageSize, search: debouncedSearch || undefined, ...dateRange, ...sortParams })),
    `${filterKey}|all`,
    'Gagal memuat data barang masuk.',
  );
  const rows = result?.rows ?? [];
  const total = result?.total ?? 0;

  const allChecked = selection.allSelected(rows);

  // Ekspor CSV untuk semua baris terfilter.
  const handleExportCsv = () => {
    downloadCsv('Data_Barang_Masuk.csv', [
      ['No', 'Tanggal', 'Nomor PO', 'No. SPK', 'Kode Barang', 'Nama Barang', 'Supplier', 'Jumlah Kedatangan', 'Jumlah Rekap'],
      ...rows.map((r, i) => [i + 1, formatDate(r.date), r.referenceNo ?? '', r.spk ?? '', r.itemCode ?? '', r.itemName, namaSupplier(r, ''), r.qtyArrived, r.qtyPurchased ?? '']),
    ]);
  };

  // Cetak: baris yang dicentang, atau semua baris terfilter bila tidak ada yang dicentang.
  // Satu formulir per baris; satuan diambil dari data barang.
  const printSelected = async () => {
    if (printing) return;
    const sumber = selection.size > 0 ? selection.rows : rows;
    if (sumber.length === 0) return;

    setPrinting(true);
    setActionError("");
    try {
      await cetakBarangMasuk(sumber);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Gagal menyiapkan dokumen cetak.");
    } finally {
      setPrinting(false);
    }
  };

  const openModal = () => setIsModalOpen(true);

  const handleSimpan = async (input: InboundScanBatchInput, key: string, cetakSetelah: boolean) => {
    const saved = await createInboundScanBatch(input, key);
    setIsModalOpen(false);
    setNotice(`Tersimpan: ${saved.passCount} barang lolos QC masuk stok, ${saved.returCount} barang tidak lolos QC dicatat sebagai retur.`);
    reload();
    if (cetakSetelah && saved.items.length > 0) {
      try {
        await cetakBarangMasuk(saved.items);
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "Gagal menyiapkan dokumen cetak.");
      }
    }
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
      <div className="flex flex-col justify-start mb-8 gap-2">
        <h1 className="text-xl font-bold tracking-tight text-gray-900 mb-1">Data barang masuk</h1>
        <p className="text-gray-500 text-sm">Kelola rincian kedatangan barang dan rekap pembelian inventaris.</p>
      </div>

      {notice && <p role="status" className="mb-4 p-3 bg-green-50 text-green-700 text-sm rounded-lg">{notice}</p>}

      {actionError && (
        <div role="alert" className="mb-4 flex items-center justify-between gap-3 p-3 bg-red-50 text-red-600 text-sm rounded-lg">
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError("")} aria-label="Tutup pesan cetak"><X className="w-4 h-4" /></button>
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col">
        {/* Toolbar */}
        <div className="p-5 border-b border-gray-100 bg-gray-50/50 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4 w-full lg:w-auto">
            <div className="relative w-full max-w-xs">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-4 w-4 text-gray-400" />
              </div>
              <input
                type="text"
                value={searchQuery}
                maxLength={100}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="block w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-xl leading-5 bg-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary sm:text-sm transition-all shadow-sm"
                placeholder="Cari kode, nama barang, atau supplier..."
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2 w-full lg:w-auto lg:justify-end">
            <Button type="button" variant="outline" onClick={printSelected} disabled={printing || (selection.size === 0 && (loading || !!error || rows.length === 0))}>
              <Printer className="w-4 h-4" />
              <span>{printing ? "Menyiapkan cetak..." : "Cetak"}</span>
            </Button>
            {canCreate && (
              <Button type="button" onClick={openModal}>
                <Plus className="w-4 h-4" />
                <span>Barang Baru</span>
              </Button>
            )}
            <Button type="button" variant="outline" onClick={handleExportCsv}>
              <FileUp className="w-4 h-4" />
              <span>Export</span>
            </Button>

            <button
              type="button"
              onClick={() => setShowFilter((v) => !v)}
              aria-expanded={showFilter}
              className={`flex items-center gap-2 px-3 py-2 border rounded-lg transition-colors text-sm font-medium ${showFilter || jumlahFilterAktif > 0 ? 'bg-primary-tint border-primary/30 text-primary' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'}`}
            >
              <Filter className="w-4 h-4" />
              <span>Filter{jumlahFilterAktif > 0 ? ` (${jumlahFilterAktif})` : ''}</span>
            </button>
          </div>
        </div>

        {showFilter && (
          <DateFilter
            day={filterDay}
            month={filterMonth}
            year={filterYear}
            onDayChange={setFilterDay}
            onMonthChange={setFilterMonth}
            onYearChange={setFilterYear}
            onReset={() => { setFilterDay(''); setFilterMonth(''); setFilterYear(''); }}
          />
        )}

        <SelectionBanner count={selection.size} onClear={selection.clear} />

        {/* Tabel */}
        <ScrollableTable ariaLabel="Tabel barang masuk">
          <table className={cn(TABLE, 'whitespace-nowrap')}>
            <thead className={`${STICKY_HEAD_CLASS} ${THEAD}`}>
              <tr>
                <th scope="col" className={cn(TH, 'text-center')}>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <SelectAllCheckbox
                      ariaLabel="Centang semua baris"
                      checked={allChecked}
                      indeterminate={rows.some((row) => selection.isSelected(row.id))}
                      onChange={() => selection.toggleMany(rows)}
                      disabled={loading || !!error || rows.length === 0}
                      className="w-4 h-4 accent-primary"
                    />
                  </label>
                </th>
                <th scope="col" className={TH}>No</th>
                <SortableTh label="Tanggal" sortKey="date" sort={sort} onSort={toggle} />
                <SortableTh label="Nomor PO" sortKey="referenceNo" sort={sort} onSort={toggle} />
                <th scope="col" className={TH}>No. SPK</th>
                <SortableTh label="Informasi Barang" sortKey="itemName" sort={sort} onSort={toggle} />
                <th scope="col" className={TH}>Supplier</th>
                <th scope="col" className={cn(TH, 'text-center')}>Jumlah Kedatangan</th>
                <th scope="col" className={cn(TH, 'text-center')}>Jumlah Rekap</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={9} className={TD_EMPTY}>Memuat data...</td></tr>
              )}
              {!loading && error && (
                <tr><td colSpan={9} className="px-6 py-10 text-center text-red-500">{error}</td></tr>
              )}
              {!loading && !error && rows.map((item, index) => (
                <tr key={item.id} className={cn(TR, 'group')}>
                  <td className={TD}>
                    <input type="checkbox" aria-label={`Centang ${item.itemName}`} checked={selection.isSelected(item.id)} onChange={() => selection.toggle(item)} className="w-4 h-4 accent-primary" />
                  </td>
                  <td className={cn(TD, 'text-gray-500 text-center')}>{index + 1}.</td>
                  <td className={cn(TD, 'text-gray-500')}>{formatDate(item.date)}</td>
                  <td className={cn(TD, 'text-gray-500')}>{item.referenceNo ?? '-'}</td>
                  <td className={cn(TD, 'text-gray-500')}>{item.spk || '-'}</td>

                  <td className={TD}>
                    <div className="flex flex-col">
                      <span className="font-bold text-gray-900">{item.itemName}</span>
                      <span className="text-xs font-mono text-gray-500 mt-0.5">{item.itemCode ?? '-'}</span>
                      <BadgeDibatalkan row={item} />
                    </div>
                  </td>

                  <td className={cn(TD, 'text-gray-600')}>{item.supplierName ?? '-'}</td>
                  <td className={cn(TD, 'text-center font-bold text-gray-800')}>{item.qtyArrived}</td>
                  <td className={cn(TD, 'text-center font-bold text-primary')}>{item.qtyPurchased ?? '-'}</td>
                </tr>
              ))}
              {!loading && !error && rows.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-6 py-10 text-center text-gray-400 italic">
                    Data tidak ditemukan untuk filter tersebut.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </ScrollableTable>

        <TableFooter total={total} unit="transaksi" />
      </div>

      {isModalOpen && <FormBarangMasukModal onClose={() => setIsModalOpen(false)} onSave={handleSimpan} />}
    </div>
  );
}
