"use client";

import DatePicker from '@/shared/components/DatePicker';
import { PIN_TINT, pin, TABLE, TD, TD_EMPTY, TH, THEAD, TR } from '@/shared/components/table-styles';
import ScrollableTable, { STICKY_HEAD_CLASS } from '@/shared/components/ScrollableTable';
import SelectAllCheckbox from '@/shared/components/SelectAllCheckbox';
import { FilterToggle } from '@/domains/inventory/components/data-barang/DataBarangToolbar';
import { PrintPdfButton } from '@/shared/components/Tombol';
import { LABEL } from '@/shared/components/form-styles';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { escapeHtml } from '@/shared/lib/escape-html';
import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { listMutations } from '@/domains/ppic/api';
import { listLocations } from '@/domains/inventory/api';
import Pagination from '@/shared/components/Pagination';
import { useApiData } from '@/shared/lib/use-api-data';
import { ExportExcellButton } from '@/shared/components/Tombol';
import { cetakHtml } from '@/shared/lib/print-html';
import { formatDate, formatDateTime } from '@/shared/lib/format-date';
import SelectField from '@/shared/components/SelectField';
import PageTitle from '@/shared/components/PageTitle';

type TipeMutasi = 'Masuk' | 'Keluar';

type MutasiBarang = {
  id: string; // "in-12" / "out-34"
  tanggal: string; // ISO, contoh: 2026-10-01T09:30
  noReferensiSpk: string;
  kodeBarang: string;
  namaItem: string;
  tipe: TipeMutasi;
  qty: number;
  lokasi: string;
};

const TIPE_OPTIONS: TipeMutasi[] = ['Masuk', 'Keluar'];

const checkboxClass = 'w-4 h-4 accent-primary cursor-pointer disabled:cursor-not-allowed';

const formatAngka = (n: number) => n.toLocaleString('id-ID');
// The API only has the date (no time of day), so a date-only value is shown without a time
const formatTanggalJam = (iso: string) => (iso.length === 10 ? formatDate(iso) : formatDateTime(iso));
// Satu kolom filter: label di atas isian
function FilterRow({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="w-56">
      <label htmlFor={id} className={LABEL}>{label}</label>
      <div className="relative">{children}</div>
    </div>
  );
}

function DateInput({ id, value, onChange, min, max }: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  min?: string;
  max?: string;
}) {
  return <DatePicker id={id} value={value} onChange={onChange} min={min} max={max} className="w-full" />;
}

export default function RekapMutasiBarang() {
  const [filterTipe, setFilterTipe] = useState<TipeMutasi | ''>('');
  const [filterLokasi, setFilterLokasi] = useState('');
  const [periodeAwal, setPeriodeAwal] = useState('');
  const [periodeAkhir, setPeriodeAkhir] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [exporting, setExporting] = useState(false);
  const [showFilter, setShowFilter] = useState(false);

  const filters = {
    tipe: filterTipe || undefined,
    lokasi: filterLokasi || undefined,
    startDate: periodeAwal || undefined,
    endDate: periodeAkhir || undefined,
    search: searchQuery.trim() || undefined,
  };
  const filterKey = JSON.stringify(filters);
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const page = pageState.key === filterKey ? pageState.page : 1;
  const { data: result, loading, error } = useApiData(
    () => listMutations({ ...filters, page, pageSize: 20 }),
    `${filterKey}|${page}`,
    'Gagal memuat rekap mutasi barang.',
  );
  const filteredData: MutasiBarang[] = result?.rows ?? [];
  const total = result?.total ?? 0;
  const { totalTransaksi, totalMasuk, totalKeluar } = result?.summary ?? { totalTransaksi: 0, totalMasuk: 0, totalKeluar: 0 };

  // Filter lokasi butuh semua kode, jadi halaman lokasi dibaca sampai habis (pageSize maks 100).
  const { data: locations } = useApiData(async () => {
    const rows = [];
    for (let page = 1; ; page++) {
      const res = await listLocations({ page, pageSize: 100 });
      rows.push(...res.rows);
      if (res.rows.length === 0 || rows.length >= res.total) return rows;
    }
  }, 'lokasi-semua', 'Gagal memuat lokasi.', 60_000);
  // The location filter of /reports/mutations uses the location code, same as `code` in GET /locations.
  const lokasiOptions = (locations ?? []).map((l) => l.code).sort();

  const checkedRows = filteredData.filter((item) => selectedIds.has(item.id));
  const allChecked = filteredData.length > 0 && checkedRows.length === filteredData.length;

  // Export & cetak pakai baris yang dicentang; kalau tidak ada, semua baris di halaman ini
  const rowsToExport = checkedRows.length > 0 ? checkedRows : filteredData;

  const toggleAll = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      filteredData.forEach((item) => (allChecked ? next.delete(item.id) : next.add(item.id)));
      return next;
    });
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleExportExcel = async () => {
    setExporting(true);
    const XLSX = await import('xlsx');
    const rows = rowsToExport.map((item, index) => ({
      'No.': index + 1,
      'Tanggal & Jam': formatTanggalJam(item.tanggal),
      'No. Referensi SPK': item.noReferensiSpk,
      'Kode Barang': item.kodeBarang,
      'Nama Item': item.namaItem,
      'Tipe': item.tipe,
      'Qty Mutasi': item.qty,
    }));
    const sheet = XLSX.utils.json_to_sheet(rows);
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, 'Mutasi Barang');
    XLSX.writeFile(book, 'Rekap_Mutasi_Barang.xlsx');
  };

  // Buka jendela berisi tabel saja lalu panggil dialog print (pilih "Save as PDF")
  const handlePrintPdf = async () => {
    const bodyRows = rowsToExport.map((item, index) => `
      <tr>
        <td class="center">${index + 1}</td>
        <td>${escapeHtml(formatTanggalJam(item.tanggal))}</td>
        <td>${escapeHtml(item.noReferensiSpk)}</td>
        <td>${escapeHtml(item.kodeBarang)}</td>
        <td>${escapeHtml(item.namaItem)}</td>
        <td>${escapeHtml(item.tipe)}</td>
        <td class="right">${formatAngka(item.qty)}</td>
      </tr>`).join('');
    const html = `<!doctype html>
      <html>
        <head>
          <title>Rekap Mutasi Barang</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 24px; color: #111; }
            h1 { font-size: 18px; margin: 0 0 16px; }
            table { width: calc(100% - 2mm); border-collapse: collapse; font-size: 12px; }
            th, td { border: 1px solid #999; padding: 6px 8px; text-align: left; }
            th { background: #eee; }
            .center { text-align: center; }
            .right { text-align: right; }
          </style>
        </head>
        <body>
          <h1>Tabel Mutasi Barang (halaman ini)</h1>
          <table>
            <thead>
              <tr><th class="center">No.</th><th>Tanggal &amp; Jam</th><th>No. Referensi SPK</th><th>Kode Barang</th><th>Nama Item</th><th>Tipe</th><th>Qty Mutasi</th></tr>
            </thead>
            <tbody>${bodyRows}</tbody>
          </table>
        </body>
      </html>`;
    try {
      await cetakHtml(html, 'rekap mutasi barang');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mencetak PDF.');
    }
  };

  const SUMMARY: [string, string][] = [
    ['Total Transaksi Mutasi', `${formatAngka(totalTransaksi)} Transaksi`],
    ['Total Barang Masuk', `+ ${formatAngka(totalMasuk)} Unit`],
    ['Total Barang Keluar', `− ${formatAngka(totalKeluar)} Unit`],
  ];
  const WIDTHS = [44, 56, 170, 200, 130, 260, 90, 120];
  const at = (n: number, cls = '', head = false) => {
    const p = pin(WIDTHS, n, 3, 0, head);
    return { className: cn(cls, p.className), style: p.style };
  };
  const reveal = checkedRows.length === 0 && 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100';
  const nFilter = [filterTipe, filterLokasi, periodeAwal, periodeAkhir].filter(Boolean).length;

  return (
    <div className="-m-4 md:-m-6 flex flex-col animate-in fade-in duration-500">
      <PageTitle title="Rekap mutasi barang" />

      <dl className="grid grid-cols-1 md:grid-cols-3 gap-px bg-gray-100 border-b border-gray-100">
        {SUMMARY.map(([label, value]) => (
          <div key={label} className="bg-white px-6 py-3">
            <dt className="text-sm text-gray-500">{label}</dt>
            <dd className="text-base font-bold text-gray-900">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="px-6 py-3 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative max-w-md w-full">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search className="h-4 w-4 text-gray-400" />
          </div>
          <input
            id="mutasi-cari"
            type="text"
            aria-label="Cari Data"
            placeholder="Cari data mutasi..."
            value={searchQuery}
            maxLength={100}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="block w-full pl-10 pr-3 py-1.5 border border-gray-200 rounded-lg leading-5 bg-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary sm:text-sm transition-all h-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1 sm:justify-end print:hidden">
          <ExportExcellButton iconOnly onClick={handleExportExcel} disabled={exporting || loading || filteredData.length === 0} />
          <PrintPdfButton iconOnly onClick={handlePrintPdf} disabled={loading || filteredData.length === 0} />
          <FilterToggle open={showFilter} count={nFilter} onToggle={() => setShowFilter((v) => !v)} />
        </div>
      </div>

      {showFilter && (
        <div className="flex flex-wrap items-end gap-4 px-6 py-3 border-b border-gray-100">
          <FilterRow id="mutasi-tipe" label="Tipe Mutasi">
            <SelectField
              aria-label="Tipe Mutasi"
              className="w-full"
              value={filterTipe}
              onValueChange={(v) => setFilterTipe(v as TipeMutasi | '')}
              options={[{ value: '', label: 'Semua Tipe' }, ...TIPE_OPTIONS.map((t) => ({ value: t, label: t }))]}
            />
          </FilterRow>
          <FilterRow id="mutasi-lokasi" label="Lokasi">
            <SelectField
              aria-label="Lokasi"
              className="w-full"
              value={filterLokasi}
              onValueChange={setFilterLokasi}
              options={[{ value: '', label: 'Semua Lokasi' }, ...lokasiOptions.map((l) => ({ value: l, label: l }))]}
            />
          </FilterRow>
          <FilterRow id="mutasi-awal" label="Periode Awal">
            <DateInput id="mutasi-awal" value={periodeAwal} onChange={setPeriodeAwal} max={periodeAkhir || undefined} />
          </FilterRow>
          <FilterRow id="mutasi-akhir" label="Periode Akhir">
            <DateInput id="mutasi-akhir" value={periodeAkhir} onChange={setPeriodeAkhir} min={periodeAwal || undefined} />
          </FilterRow>
        </div>
      )}

      <ScrollableTable ariaLabel="Tabel mutasi barang" reserve={112}>
        <table className={`${TABLE} whitespace-nowrap`}>
          <thead className={`${STICKY_HEAD_CLASS} ${THEAD}`}>
            <tr>
              <th scope="col" {...at(0, cn(TH, 'text-center'), true)}>
                <SelectAllCheckbox
                  ariaLabel="Centang semua"
                  checked={allChecked}
                  indeterminate={checkedRows.length > 0}
                  disabled={filteredData.length === 0}
                  onChange={toggleAll}
                  className={checkboxClass}
                />
              </th>
              <th scope="col" {...at(1, TH, true)}>No</th>
              <th scope="col" {...at(2, TH, true)}>Tanggal &amp; Jam</th>
              <th scope="col" {...at(3, TH, true)}>No. Referensi SPK</th>
              <th scope="col" {...at(4, TH, true)}>Kode Barang</th>
              <th scope="col" {...at(5, TH, true)}>Nama Item</th>
              <th scope="col" {...at(6, TH, true)}>Tipe</th>
              <th scope="col" {...at(7, cn(TH, 'text-right'), true)}>Qty Mutasi</th>
            </tr>
          </thead>
          <tbody className="text-gray-600">
            {filteredData.map((item, index) => (
              <tr
                key={item.id}
                className={cn(TR, 'group transition-colors', selectedIds.has(item.id) && PIN_TINT)}
              >
                <td {...at(0, cn(TD, 'text-center'))}>
                  <input
                    type="checkbox"
                    checked={selectedIds.has(item.id)}
                    onChange={() => toggleOne(item.id)}
                    aria-label={`Centang ${item.noReferensiSpk}`}
                    className={cn(checkboxClass, reveal)}
                  />
                </td>
                <td {...at(1, cn(TD, 'text-gray-500'))}>{(page - 1) * 20 + index + 1}</td>
                <td {...at(2, TD)}>{formatTanggalJam(item.tanggal)}</td>
                <td {...at(3, cn(TD, 'truncate'))}>{item.noReferensiSpk}</td>
                <td {...at(4, TD)}>{item.kodeBarang}</td>
                <td {...at(5, cn(TD, 'truncate'))}>{item.namaItem}</td>
                <td {...at(6, TD)}>{item.tipe}</td>
                <td {...at(7, cn(TD, 'text-right tabular-nums'))}>
                  {item.tipe === 'Masuk' ? '+' : '−'} {formatAngka(item.qty)}
                </td>
              </tr>
            ))}
            {filteredData.length === 0 && (
              <tr>
                <td colSpan={8} className={TD_EMPTY}>
                  {loading ? 'Memuat data...' : error || 'Data tidak ditemukan.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </ScrollableTable>
      <Pagination page={page} pageSize={20} total={total} onPageChange={(next) => setPageState({ key: filterKey, page: next })} />
    </div>
  );
}
