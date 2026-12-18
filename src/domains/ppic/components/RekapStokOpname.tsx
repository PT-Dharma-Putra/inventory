"use client";

import { PIN_TINT, pin, rowOpen, TABLE, TD, TD_EMPTY, TH, THEAD, TR } from '@/shared/components/table-styles';
import { usePageSize } from '@/shared/lib/use-page-size';
import ScrollableTable, { STICKY_HEAD_CLASS } from '@/shared/components/ScrollableTable';
import SelectAllCheckbox from '@/shared/components/SelectAllCheckbox';
import { PrintPdfButton } from '@/shared/components/Tombol';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { escapeHtml } from '@/shared/lib/escape-html';
import React, { useState } from 'react';
import { getStockOpnameSummary, listMutations } from '@/domains/ppic/api';
import Pagination from '@/shared/components/Pagination';
import { useApiData } from '@/shared/lib/use-api-data';
import { ExportExcellButton } from '@/shared/components/Tombol';
import { cetakHtml } from '@/shared/lib/print-html';
import { formatDate, formatDateTime } from '@/shared/lib/format-date';
import SelectField from '@/shared/components/SelectField';
import PageTitle from '@/shared/components/PageTitle';
import ListToolbar from '@/shared/components/ListToolbar';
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
};

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

const checkboxClass = 'w-4 h-4 accent-primary cursor-pointer disabled:cursor-not-allowed';

const formatAngka = (n: number) => n.toLocaleString('id-ID');
// The API only has the date (no time of day), so a date-only value is shown without a time
const formatTanggalJam = (iso: string) => (iso.length === 10 ? formatDate(iso) : formatDateTime(iso));
// YYYY-MM -> "September 2026"
const formatPeriode = (periode: string) => {
  const [y, m] = periode.split('-');
  return `${BULAN[Number(m) - 1]} ${y}`;
};

export default function RekapStokOpnameMutasiStok() {
  const pageSize = usePageSize();
  // State periode dipindah ke atas karena ringkasan mengikutinya
  const [filterPeriode, setFilterPeriode] = useState('');
  const [exporting, setExporting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const detail = useDetailParam();

  // ponytail: no period-list endpoint, so offer the last 24 months
  const periodeOptions = Array.from({ length: 24 }, (_, i) => {
    const d = new Date(new Date().getFullYear(), new Date().getMonth() - i, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });

  const search = searchQuery.trim() || undefined;
  const listKey = `${filterPeriode}|${search ?? ''}`;
  const [pageState, setPageState] = useState({ key: listKey, page: 1 });
  const page = pageState.key === listKey ? pageState.page : 1;
  const { data: result, loading, error } = useApiData(
    () => {
      if (!filterPeriode) return listMutations({ page, pageSize, search });
      const [y, m] = filterPeriode.split('-').map(Number);
      const last = new Date(y, m, 0).getDate();
      return listMutations({ page, pageSize, search, startDate: `${filterPeriode}-01`, endDate: `${filterPeriode}-${String(last).padStart(2, '0')}` });
    },
    `${listKey}|${page}`,
    'Gagal memuat rekap mutasi stok.',
  );
  const filteredData: MutasiBarang[] = result?.rows ?? [];
  const total = result?.total ?? 0;

  // Ringkasan stok opname mengikuti periode yang dipilih (semua periode kalau kosong)
  const summaryParams = filterPeriode ? { year: Number(filterPeriode.slice(0, 4)), month: Number(filterPeriode.slice(5, 7)) } : undefined;
  const { data: summary, error: summaryError } = useApiData(
    () => getStockOpnameSummary(summaryParams),
    filterPeriode || 'all',
    'Gagal memuat ringkasan stok opname.',
  );
  const ringkasan = summary ?? { totalAudit: 0, totalItemSelisih: 0, totalAdjustmentNilai: 0 };

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const { index: detailIndex, row: detailRow, prev, next } = detailNav(filteredData, (r) => r.id, detail.detailId);
  const checkedRows = filteredData.filter((item) => selectedIds.has(item.id));
  const allChecked = filteredData.length > 0 && checkedRows.length === filteredData.length;

  // Export & cetak pakai baris yang dicentang; kalau tidak ada, semua hasil filter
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
    XLSX.writeFile(book, 'Rekap_Stok_Opname_Mutasi_Stok.xlsx');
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
          <title>Rekap Stok Opname &amp; Mutasi Stok</title>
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
      await cetakHtml(html, 'rekap stok opname');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mencetak PDF.');
    }
  };

  const adjustment = ringkasan.totalAdjustmentNilai;

  const SUMMARY: [string, string][] = [
    ['Total Audit Stok Opname', `${formatAngka(ringkasan.totalAudit)} kali selesai`],
    ['Total Item Selisih', `${formatAngka(ringkasan.totalItemSelisih)} item`],
    ['Total Adjusment Nilai (Rp)', `${adjustment < 0 ? '−' : '+'} ${formatAngka(Math.abs(adjustment))} (${adjustment < 0 ? 'Kerugian' : 'Keuntungan'})`],
  ];
  const WIDTHS = [44, 170, 200, 130, 260, 90, 120];
  const at = (n: number, cls = '', head = false) => {
    const p = pin(WIDTHS, n, 2, 0, head);
    return { className: cn(cls, p.className), style: p.style };
  };
  const reveal = checkedRows.length === 0 && 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100';

  return (
    <div className="list-card animate-in fade-in duration-500">
      <PageTitle title="Rekap stok opname &amp; mutasi stok" />

      {summaryError && <p role="alert" className="mx-4 mt-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg">{summaryError}</p>}
      <dl className="grid grid-cols-1 md:grid-cols-3 gap-px bg-gray-100 border-b border-gray-100">
        {SUMMARY.map(([label, value]) => (
          <div key={label} className="bg-white px-4 py-3">
            <dt className="text-sm text-gray-500">{label}</dt>
            <dd className="text-base font-bold text-gray-900">{value}</dd>
          </div>
        ))}
      </dl>

      <ListToolbar
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        placeholder="Cari data mutasi..."
        searchLabel="Cari data mutasi"
        actions={<>
          <ExportExcellButton iconOnly onClick={handleExportExcel} disabled={exporting || loading || filteredData.length === 0} />
          <PrintPdfButton iconOnly onClick={handlePrintPdf} disabled={loading || filteredData.length === 0} />
        </>}
      >
        <SelectField
          aria-label="Periode"
          className="w-56 h-9"
          value={filterPeriode}
          onValueChange={setFilterPeriode}
          options={[{ value: '', label: 'Semua Periode' }, ...periodeOptions.map((p) => ({ value: p, label: formatPeriode(p) }))]}
        />
      </ListToolbar>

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
              <th scope="col" {...at(1, TH, true)}>Tanggal &amp; Jam</th>
              <th scope="col" {...at(2, TH, true)}>No. Referensi SPK</th>
              <th scope="col" {...at(3, TH, true)}>Kode Barang</th>
              <th scope="col" {...at(4, TH, true)}>Nama Item</th>
              <th scope="col" {...at(5, TH, true)}>Tipe</th>
              <th scope="col" {...at(6, cn(TH, 'text-right'), true)}>Qty Mutasi</th>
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
      <Pagination page={page} pageSize={pageSize} total={total} onPageChange={(next) => setPageState({ key: listKey, page: next })} />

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
            ['Tanggal & jam', formatTanggalJam(detailRow.tanggal)],
            ['Tipe', detailRow.tipe],
            ['No. referensi SPK', detailRow.noReferensiSpk],
            ['Kode barang', detailRow.kodeBarang],
            ['Nama item', detailRow.namaItem],
            ['Qty mutasi', `${detailRow.tipe === 'Masuk' ? '+' : '−'} ${formatAngka(detailRow.qty)}`],
          ]} />
        </DetailSheet>
      )}
    </div>
  );
}
