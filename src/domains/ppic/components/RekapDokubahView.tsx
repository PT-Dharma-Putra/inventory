"use client";

import DatePicker from '@/shared/components/DatePicker';
import { PIN_TINT, pin, ROW_IGNORE, TABLE, TD, TD_EMPTY, TH, THEAD, TR } from '@/shared/components/table-styles';
import ScrollableTable, { STICKY_HEAD_CLASS } from '@/shared/components/ScrollableTable';
import SelectAllCheckbox from '@/shared/components/SelectAllCheckbox';
import { FilterToggle } from '@/domains/inventory/components/data-barang/DataBarangToolbar';
import { PrintPdfButton } from '@/shared/components/Tombol';
import { LABEL } from '@/shared/components/form-styles';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { escapeHtml } from '@/shared/lib/escape-html';
import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import { getStatusBadge, STATUS_OPTIONS } from '@/domains/ppic/components/Dokubah';
import { formatRupiah, type StatusDokubah } from '@/domains/ppic/data/dokubah';
import { listDokubahRows, STATUS_TO_UI, statusToApi } from '@/domains/ppic/api';
import Pagination from '@/shared/components/Pagination';
import { useApiData } from '@/shared/lib/use-api-data';
import { ExportExcellButton } from '@/shared/components/Tombol';
import { cetakHtml } from '@/shared/lib/print-html';
import { useSelection } from '@/shared/lib/use-selection';
import SortableTh, { useSort } from '@/shared/components/SortableTh';
import SelectionBanner from '@/shared/components/SelectionBanner';
import SelectField from '@/shared/components/SelectField';
import PageTitle from '@/shared/components/PageTitle';

const checkboxClass = 'w-4 h-4 accent-primary cursor-pointer disabled:cursor-not-allowed';

type Props = {
  detailPath: (id: number) => string;
  // PPIC shows Anggaran / Realisasi / Sisa Anggaran; Gudang shows only SPK, client and status.
  showAnggaran?: boolean;
  // Gudang: header kolom bisa diurutkan.
  sortable?: boolean;
};

export default function RekapDokubahView({ detailPath, showAnggaran = false, sortable = false }: Props) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilter, setShowFilter] = useState(false);
  const [filterStatus, setFilterStatus] = useState<StatusDokubah | ''>('');
  const [filterDari, setFilterDari] = useState('');
  const [filterSampai, setFilterSampai] = useState('');

  const filters = {
    search: searchQuery.trim() || undefined,
    status: filterStatus ? statusToApi(filterStatus) : undefined,
    startDate: filterDari || undefined,
    endDate: filterSampai || undefined,
  };
  const { sort, toggle, params: sortParams } = useSort();
  const sortQuery = sortable ? sortParams : {};
  const filterKey = JSON.stringify({ ...filters, ...sortQuery });
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const page = pageState.key === filterKey ? pageState.page : 1;
  const setPage = (next: number) => setPageState({ key: filterKey, page: next });
  // The list rows already carry the rupiah realisation, so no per-row detail calls.
  const { data: result, loading, error } = useApiData(
    () => listDokubahRows({ ...filters, ...sortQuery, page, pageSize: 20 }),
    `${filterKey}|${page}`,
    'Gagal memuat rekap Dokubah.',
  );
  const total = result?.total ?? 0;
  const summary = result?.summary;
  const filteredData = (result?.rows ?? []).map((row) => ({
    ...row,
    status: STATUS_TO_UI[row.status],
    realisasi: row.totalRealisasiNilai,
    sisa: row.totalAnggaran - row.totalRealisasiNilai,
  }));

  // Ringkasan dari API, dihitung atas semua SPK yang cocok dengan filter (bukan hanya halaman ini)
  const totalSpkAktif = summary?.totalApproved ?? 0;
  const totalSpkOverbudget = summary?.overbudgetCount ?? 0;
  // Satuan bahan berbeda-beda, jadi pemakaian material dibandingkan dalam nilai rupiah
  const nilaiKuota = summary?.nilaiKuota ?? 0;
  const nilaiRealisasi = summary?.nilaiRealisasi ?? 0;
  const persenMaterial = nilaiKuota === 0 ? 0 : Math.round((nilaiRealisasi / nilaiKuota) * 100);

  // Pilihan bertahan lintas pencarian/filter/urutan; hilang saat layar ditutup.
  const selection = useSelection<(typeof filteredData)[number]>();
  // Export/cetak memakai seluruh baris terpilih, termasuk yang sedang tidak tampak.
  const checkedRows = selection.rows;
  const allChecked = selection.allSelected(filteredData);

  // Export & cetak pakai baris yang dicentang; kalau tidak ada yang dicentang, semua baris di halaman ini
  const rowsToExport = checkedRows.length > 0 ? checkedRows : filteredData;

  const toggleAll = () => selection.toggleMany(filteredData);

  const handleExportExcel = async () => {
    const XLSX = await import('xlsx');
    const rows = rowsToExport.map((item, index) => ({
      'No.': index + 1,
      'No. SPK': item.noSpk,
      'Klien & Proyek': item.client,
      ...(showAnggaran ? { 'Anggaran': item.totalAnggaran, 'Realisasi': item.realisasi, 'Sisa Anggaran': item.sisa } : {}),
      'Status': item.status,
    }));
    const sheet = XLSX.utils.json_to_sheet(rows);
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, 'Rekap Dokubah');
    XLSX.writeFile(book, 'Rekap_Dokubah_PPIC.xlsx');
  };

  // Buka jendela berisi tabel saja lalu panggil dialog print (pilih "Save as PDF")
  const handlePrintPdf = async () => {
    const bodyRows = rowsToExport.map((item, index) => `
      <tr>
        <td class="center">${index + 1}</td>
        <td>${escapeHtml(item.noSpk)}</td>
        <td>${escapeHtml(item.client)}</td>
        ${showAnggaran ? `<td class="right">${formatRupiah(item.totalAnggaran)}</td>
        <td class="right">${formatRupiah(item.realisasi)}</td>
        <td class="right">${formatRupiah(item.sisa)}</td>` : ''}
        <td>${escapeHtml(item.status)}</td>
      </tr>`).join('');
    const html = `<!doctype html>
      <html>
        <head>
          <title>Rekap Dokubah PPIC</title>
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
          <h1>Rekapitulasi Dokubah per SPK</h1>${checkedRows.length === 0 && total > filteredData.length ? `<p>Halaman ini (${filteredData.length} dari ${total} data)</p>` : ''}
          <table>
            <thead>
              <tr><th class="center">No.</th><th>No. SPK</th><th>Klien &amp; Proyek</th>${showAnggaran ? '<th>Anggaran</th><th>Realisasi</th><th>Sisa Anggaran</th>' : ''}<th>Status</th></tr>
            </thead>
            <tbody>${bodyRows}</tbody>
          </table>
        </body>
      </html>`;
    try {
      await cetakHtml(html, 'rekap dokubah');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mencetak PDF.');
    }
  };

  const SUMMARY: [string, string, boolean?][] = [
    ['Total SPK Aktif', `${totalSpkAktif} Proyek`],
    ['Penggunaan Material Total', `${persenMaterial} % dari total material`],
    ['Peringatan SPK Overbudget', `${totalSpkOverbudget} Proyek`, totalSpkOverbudget > 0],
  ];
  // Kolom: centang, No, No. SPK (beku di kiri), Klien, [Anggaran, Realisasi, Sisa], Status.
  const WIDTHS = [44, 56, 180, 260, ...(showAnggaran ? [150, 150, 150] : []), 140];
  const PIN_LEFT = 3;
  const at = (n: number, cls = '', head = false) => {
    const p = pin(WIDTHS, n, PIN_LEFT, 0, head);
    return { className: cn(cls, p.className), style: p.style };
  };
  const reveal = selection.size === 0 && 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100';
  const nFilter = [filterStatus, filterDari, filterSampai].filter(Boolean).length;
  const sortHead = (n: number, label: string, key: string) => sortable
    ? <SortableTh label={label} sortKey={key} sort={sort} onSort={toggle} {...at(n, TH, true)} />
    : <th scope="col" {...at(n, TH, true)}>{label}</th>;

  return (
    <div className="-m-4 md:-m-6 flex flex-col animate-in fade-in duration-500">
      <PageTitle title="Rekap dokubah" />

      <dl className="grid grid-cols-1 md:grid-cols-3 gap-px bg-gray-100 border-b border-gray-100">
        {SUMMARY.map(([label, value, warn]) => (
          <div key={label} className="bg-white px-6 py-3">
            <dt className="text-sm text-gray-500">{label}</dt>
            <dd className={`text-base font-bold ${warn ? 'text-red-600' : 'text-gray-900'}`}>{value}</dd>
          </div>
        ))}
      </dl>

      <div className="px-6 py-3 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative max-w-md w-full">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search className="h-4 w-4 text-gray-400" />
          </div>
          <input
            id="rekap-cari"
            type="text"
            aria-label="Cari Data"
            value={searchQuery}
            maxLength={100}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="No. SPK atau klien"
            className="block w-full pl-10 pr-3 py-1.5 border border-gray-200 rounded-lg leading-5 bg-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary sm:text-sm transition-all h-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1 sm:justify-end print:hidden">
          <ExportExcellButton iconOnly onClick={handleExportExcel} disabled={loading || filteredData.length === 0} />
          <PrintPdfButton iconOnly onClick={handlePrintPdf} disabled={loading || filteredData.length === 0} />
          <FilterToggle open={showFilter} count={nFilter} onToggle={() => setShowFilter((v) => !v)} />
        </div>
      </div>

      {showFilter && (
        <div className="flex flex-wrap items-end gap-4 px-6 py-3 border-b border-gray-100">
          <div>
            <label className={LABEL}>Status SPK</label>
            <SelectField
              aria-label="Status SPK"
              className="w-56"
              value={filterStatus}
              onValueChange={(v) => setFilterStatus(v as StatusDokubah | '')}
              options={[{ value: '', label: 'Semua Status' }, ...STATUS_OPTIONS.map((s) => ({ value: s, label: s }))]}
            />
          </div>
          <div>
            <span className={LABEL}>Periode</span>
            <div className="flex items-center gap-2">
              <DatePicker aria-label="Periode dari" value={filterDari} onChange={setFilterDari} />
              <span className="text-xs text-gray-500">s/d</span>
              <DatePicker aria-label="Periode sampai" value={filterSampai} onChange={setFilterSampai} />
            </div>
          </div>
        </div>
      )}

      <SelectionBanner count={selection.size} onClear={selection.clear} />

      <ScrollableTable ariaLabel="Tabel rekapitulasi Dokubah per SPK" reserve={112}>
        <table className={`${TABLE} whitespace-nowrap`}>
          <thead className={`${STICKY_HEAD_CLASS} ${THEAD}`}>
            <tr>
              <th scope="col" {...at(0, cn(TH, 'text-center'), true)}>
                <SelectAllCheckbox
                  ariaLabel="Centang semua"
                  checked={allChecked}
                  indeterminate={filteredData.some((r) => selection.isSelected(r.id))}
                  disabled={filteredData.length === 0}
                  onChange={toggleAll}
                  className={checkboxClass}
                />
              </th>
              <th scope="col" {...at(1, TH, true)}>No</th>
              {sortHead(2, 'No. SPK', 'noSpk')}
              {sortHead(3, 'Klien & Proyek', 'client')}
              {showAnggaran && (
                <>
                  <th scope="col" {...at(4, TH, true)}>Anggaran</th>
                  <th scope="col" {...at(5, TH, true)}>Realisasi</th>
                  <th scope="col" {...at(6, TH, true)}>Sisa Anggaran</th>
                </>
              )}
              {sortHead(WIDTHS.length - 1, 'Status', 'status')}
            </tr>
          </thead>
          <tbody className="text-gray-600">
            {filteredData.map((item, index) => (
              <tr
                key={item.id}
                onClick={(e) => { if (!(e.target as Element).closest(ROW_IGNORE)) router.push(detailPath(item.id)); }}
                className={cn(TR, 'group cursor-pointer transition-colors', selection.isSelected(item.id) && PIN_TINT)}
              >
                {/* Sel centang tidak ikut membuka halaman detail */}
                <td {...at(0, cn(TD, 'text-center'))}>
                  <input
                    type="checkbox"
                    checked={selection.isSelected(item.id)}
                    onChange={() => selection.toggle(item)}
                    aria-label={`Centang ${item.noSpk}`}
                    className={cn(checkboxClass, reveal)}
                  />
                </td>
                <td {...at(1, cn(TD, 'text-gray-500'))}>{(page - 1) * 20 + index + 1}</td>
                <td {...at(2, cn(TD, 'font-semibold text-gray-900 truncate'))}>
                  {/* Link supaya baris tetap bisa dibuka lewat keyboard; klik di sel lain ditangani onClick baris */}
                  <Link href={detailPath(item.id)} className="hover:underline">
                    {item.noSpk}
                  </Link>
                </td>
                <td {...at(3, cn(TD, 'truncate'))}>{item.client}</td>
                {showAnggaran && (
                  <>
                    <td {...at(4, TD)}>{formatRupiah(item.totalAnggaran)}</td>
                    <td {...at(5, TD)}>{formatRupiah(item.realisasi)}</td>
                    <td {...at(6, cn(TD, item.sisa < 0 && 'text-red-600 font-semibold'))}>{formatRupiah(item.sisa)}</td>
                  </>
                )}
                <td {...at(WIDTHS.length - 1, TD)}>{getStatusBadge(item.status)}</td>
              </tr>
            ))}
            {filteredData.length === 0 && (
              <tr>
                <td colSpan={WIDTHS.length} className={TD_EMPTY}>
                  {loading ? 'Memuat data...' : error || 'Data tidak ditemukan.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </ScrollableTable>
      <Pagination page={page} pageSize={20} total={total} onPageChange={setPage} />
    </div>
  );
}
