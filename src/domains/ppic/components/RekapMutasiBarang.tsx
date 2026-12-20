"use client";

import DatePicker from '@/shared/components/DatePicker';
import { monthStart, todayIso } from '@/domains/inventory/date';
import { usePageSize } from '@/shared/lib/use-page-size';
import { PIN_TINT, pin, rowOpen, TABLE, TD, TD_EMPTY, TH, THEAD, TR } from '@/shared/components/table-styles';
import StatCard from '@/shared/components/StatCard';
import ListToolbar from '@/shared/components/ListToolbar';
import SortableTh, { useSort } from '@/shared/components/SortableTh';
import { useDebouncedValue } from '@/shared/lib/use-debounced-value';
import ScrollableTable, { STICKY_HEAD_CLASS } from '@/shared/components/ScrollableTable';
import SelectAllCheckbox from '@/shared/components/SelectAllCheckbox';
import { FilterToggle } from '@/domains/inventory/components/data-barang/DataBarangToolbar';
import { PrintPdfButton } from '@/shared/components/Tombol';
import { LABEL } from '@/shared/components/form-styles';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { escapeHtml } from '@/shared/lib/escape-html';
import React, { useState } from 'react';
import { listMutations } from '@/domains/ppic/api';
import { listLocations } from '@/domains/inventory/api';
import Pagination from '@/shared/components/Pagination';
import { useApiData } from '@/shared/lib/use-api-data';
import { ExportExcellButton } from '@/shared/components/Tombol';
import { cetakHtml } from '@/shared/lib/print-html';
import { formatDate, formatDateTime } from '@/shared/lib/format-date';
import SelectField from '@/shared/components/SelectField';
import PageTitle from '@/shared/components/PageTitle';
import DetailSheet from '@/shared/components/DetailSheet';
import DetailFields from '@/shared/components/DetailFields';
import { detailNav, useDetailParam } from '@/shared/hooks/useDetailParam';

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
  const pageSize = usePageSize();
  const [filterTipe, setFilterTipe] = useState<TipeMutasi | ''>('');
  const [filterLokasi, setFilterLokasi] = useState('');
  const [periodeAwal, setPeriodeAwal] = useState(monthStart());
  const [periodeAkhir, setPeriodeAkhir] = useState(todayIso());
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [exporting, setExporting] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const detail = useDetailParam();

  const filters = {
    tipe: filterTipe || undefined,
    lokasi: filterLokasi || undefined,
    startDate: periodeAwal || undefined,
    endDate: periodeAkhir || undefined,
    search: useDebouncedValue(searchQuery.trim()) || undefined,
  };
  const { sort, toggle, params: sortParams } = useSort();
  const filterKey = JSON.stringify([filters, sortParams]);
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const page = pageState.key === filterKey ? pageState.page : 1;
  const { data: result, loading, error } = useApiData(
    () => listMutations({ ...filters, ...sortParams, page, pageSize }),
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

  const { index: detailIndex, row: detailRow, prev, next } = detailNav(filteredData, (r) => r.id, detail.detailId);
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

  const WIDTHS = [44, 170, 200, 130, 260, 90, 120];
  const at = (n: number, cls = '', head = false) => {
    const p = pin(WIDTHS, n, 2, 0, head);
    return { className: cn(cls, p.className), style: p.style };
  };
  const reveal = checkedRows.length === 0 && 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100';
  const nFilter = [filterTipe, filterLokasi, periodeAwal, periodeAkhir].filter(Boolean).length;

  return (
    <div className="flex flex-col">
      <PageTitle
        title="Mutasi barang"
        actions={<>
          <ExportExcellButton iconOnly onClick={handleExportExcel} disabled={exporting || loading || filteredData.length === 0} />
          <PrintPdfButton iconOnly onClick={handlePrintPdf} disabled={loading || filteredData.length === 0} />
        </>}
      />

      <div className="mb-(--section-gap) grid grid-cols-1 gap-(--section-gap) sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Mutasi" value={result ? formatAngka(totalTransaksi) : undefined} hint="Transaksi" error={error ?? undefined} />
        <StatCard label="Masuk" value={result ? `+ ${formatAngka(totalMasuk)}` : undefined} hint="Unit" error={error ?? undefined} />
        <StatCard label="Keluar" value={result ? `− ${formatAngka(totalKeluar)}` : undefined} hint="Unit" error={error ?? undefined} />
      </div>

      <div className="list-card">

      <ListToolbar
        searchValue={searchQuery}
        onSearchChange={(v) => setSearchQuery(v)}
        placeholder="Cari mutasi"
        searchLabel="Cari data"
        actions={<>
          <FilterToggle open={showFilter} count={nFilter} onToggle={() => setShowFilter((v) => !v)} />
        </>}
      />

      {showFilter && (
        <div className="flex flex-wrap items-end gap-4 px-4 py-3 border-b border-gray-100">
          <FilterRow id="mutasi-tipe" label="Tipe mutasi">
            <SelectField
              aria-label="Tipe mutasi"
              className="w-full"
              value={filterTipe}
              onValueChange={(v) => setFilterTipe(v as TipeMutasi | '')}
              options={[{ value: '', label: 'Semua tipe' }, ...TIPE_OPTIONS.map((t) => ({ value: t, label: t }))]}
            />
          </FilterRow>
          <FilterRow id="mutasi-lokasi" label="Lokasi">
            <SelectField
              aria-label="Lokasi"
              className="w-full"
              value={filterLokasi}
              onValueChange={setFilterLokasi}
              options={[{ value: '', label: 'Semua lokasi' }, ...lokasiOptions.map((l) => ({ value: l, label: l }))]}
            />
          </FilterRow>
          <FilterRow id="mutasi-awal" label="Periode awal">
            <DateInput id="mutasi-awal" value={periodeAwal} onChange={setPeriodeAwal} max={periodeAkhir || undefined} />
          </FilterRow>
          <FilterRow id="mutasi-akhir" label="Periode akhir">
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
              <SortableTh label="Tanggal" sortKey="tanggal" sort={sort} onSort={toggle} {...at(1, TH, true)} />
              <SortableTh label="No. referensi SPK" sortKey="noReferensiSpk" sort={sort} onSort={toggle} {...at(2, TH, true)} />
              <SortableTh label="Kode barang" sortKey="kodeBarang" sort={sort} onSort={toggle} {...at(3, TH, true)} />
              <SortableTh label="Nama barang" sortKey="namaItem" sort={sort} onSort={toggle} {...at(4, TH, true)} />
              <SortableTh label="Tipe" sortKey="tipe" sort={sort} onSort={toggle} {...at(5, TH, true)} />
              <SortableTh label="Jumlah mutasi" sortKey="qty" sort={sort} onSort={toggle} align="right" {...at(6, cn(TH, 'text-right'), true)} />
            </tr>
          </thead>
          <tbody className="text-gray-600">
            {filteredData.map((item) => (
              <tr
                key={item.id}
                {...rowOpen(() => detail.show(item.id))}
                className={cn(TR, 'group transition-colors cursor-pointer', (selectedIds.has(item.id) || item.id === detail.detailId) && PIN_TINT)}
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
                <td {...at(1, TD)}>{formatTanggalJam(item.tanggal)}</td>
                <td {...at(2, cn(TD, 'truncate'))}>{item.noReferensiSpk}</td>
                <td {...at(3, TD)}>{item.kodeBarang}</td>
                <td {...at(4, cn(TD, 'truncate'))}>{item.namaItem}</td>
                <td {...at(5, TD)}>{item.tipe}</td>
                <td {...at(6, cn(TD, 'text-right tabular-nums'))}>
                  {item.tipe === 'Masuk' ? '+' : '−'} {formatAngka(item.qty)}
                </td>
              </tr>
            ))}
            {filteredData.length === 0 && (
              <tr>
                <td colSpan={7} className={TD_EMPTY}>
                  {loading ? 'Memuat data...' : error || 'Data tidak ditemukan.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </ScrollableTable>
      <Pagination page={page} pageSize={pageSize} total={total} onPageChange={(next) => setPageState({ key: filterKey, page: next })} />

      {detailRow && (
        <DetailSheet
          open
          onOpenChange={(open) => { if (!open) detail.closeDetail(); }}
          title={detailRow.namaItem}
          subtitle={`${detailRow.tipe} · ${formatTanggalJam(detailRow.tanggal)}`}
          position={{ index: detailIndex, total: filteredData.length }}
          onPrev={prev ? () => detail.setDetail(prev.id) : undefined}
          onNext={next ? () => detail.setDetail(next.id) : undefined}
        >
          <DetailFields items={[
            ['Tanggal', formatTanggalJam(detailRow.tanggal)],
            ['Tipe', detailRow.tipe],
            ['No. referensi SPK', detailRow.noReferensiSpk],
            ['Kode barang', detailRow.kodeBarang],
            ['Nama barang', detailRow.namaItem],
            ['Lokasi', detailRow.lokasi],
            ['Jumlah mutasi', `${detailRow.tipe === 'Masuk' ? '+' : '−'} ${formatAngka(detailRow.qty)}`],
          ]} />
        </DetailSheet>
      )}
      </div>
    </div>
  );
}
