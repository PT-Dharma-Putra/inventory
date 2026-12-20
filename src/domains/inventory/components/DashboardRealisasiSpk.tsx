"use client";

import React, { useState } from 'react';
import { usePageSize } from '@/shared/lib/use-page-size';
import { usePathname, useRouter } from 'next/navigation';
import { AlertCircle, Inbox, Loader2 } from 'lucide-react';
import StatCard from '@/shared/components/StatCard';
import { formatRupiah } from '@/domains/ppic/data/dokubah';
import { toDateRange } from '@/domains/inventory/date';
import { loadRealisasiList, periodeLabel, type RealisasiListRow, type StatusRealisasi } from '@/domains/inventory/components/RealisasiSPK';
import { exportRealisasiExcel, printRealisasiPdf } from '@/domains/inventory/export/realisasi';
import { useApiData } from '@/shared/lib/use-api-data';
import { useDebouncedValue } from '@/shared/lib/use-debounced-value';
import { usePage } from '@/shared/lib/use-page';
import Pagination from '@/shared/components/Pagination';
import SortableTh, { useSort } from '@/shared/components/SortableTh';
import DateFilter from '@/shared/components/DateFilter';
import { ExportExcellButton, PrintPdfButton } from '@/shared/components/Tombol';
import { Button } from '@/components/ui/button';
import StatusBadge from '@/shared/components/StatusBadge';
import { pin, PIN_TINT, ROW_IGNORE, TABLE, TD, TH, THEAD, TR } from '@/shared/components/table-styles';
import ScrollableTable, { STICKY_HEAD_CLASS } from '@/shared/components/ScrollableTable';
import { cn } from '@/lib/utils';
import DataBarangToolbar, { FilterToggle } from './data-barang/DataBarangToolbar';

// Centang baris tersembunyi sampai baris di-hover/fokus; semua tampil begitu ada yang terpilih.
const REVEAL = 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100';
const W = { check: 40, spk: 230, client: 280, angka: 150, status: 130 };
import Notice from "@/shared/components/Notice";
import PageTitle from '@/shared/components/PageTitle';

const checkboxClass = 'w-4 h-4 accent-primary rounded cursor-pointer disabled:cursor-not-allowed';

const statusBadge = (s: StatusRealisasi | null) => s === null ? <span className="text-gray-400">-</span> : (
  <StatusBadge tone={s === 'Untung' ? 'green' : 'red'}>{s}</StatusBadge>
);

// Layar Gudang, PPIC, dan Purchasing: rincian dibuka di divisi sendiri.
export default function RealisasiSpk() {
  const pathname = usePathname();
  return <RealisasiSpkReport rowHref={(id) => `${pathname}/${encodeURIComponent(id)}`} />;
}

// rowHref: when given, rows are clickable and open the detail page.
export function RealisasiSpkReport({ rowHref }: { rowHref?: (id: string) => string }) {
  const pageSize = usePageSize();
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebouncedValue(searchQuery);
  const [showFilter, setShowFilter] = useState(false);
  const [filterDay, setFilterDay] = useState('');
  const [filterMonth, setFilterMonth] = useState('');
  const [filterYear, setFilterYear] = useState('');
  const [selected, setSelected] = useState(() => new Map<string, RealisasiListRow>()); // lintas halaman
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');

  const { sort, toggle, params: sortParams } = useSort();
  const activeCount = [filterDay, filterMonth, filterYear].filter(Boolean).length;
  const periode = periodeLabel(filterDay, filterMonth, filterYear);

  // Data diambil sekali per periode, lalu dicari, diurutkan, dan dipaginasi di sini (jumlah SPK kecil).
  const range = toDateRange(filterDay, filterMonth, filterYear);
  const { data: semua, loading, error } = useApiData(
    () => loadRealisasiList(range),
    `realisasi-outbound|${JSON.stringify(range)}|all`,
    'Gagal memuat realisasi Dokubah.',
  );
  const q = debouncedSearch.trim().toLowerCase();
  const filtered = (semua ?? [])
    .filter((r) => !q || r.noSpk.toLowerCase().includes(q) || r.client.toLowerCase().includes(q))
    .sort((a, b) => {
      if (!sort) return 0;
      const by = sort.by as 'noSpk' | 'client' | 'realisasi';
      const d = by === 'realisasi' ? a.realisasi - b.realisasi : a[by].localeCompare(b[by]);
      return sort.dir === 'asc' ? d : -d;
    });
  const total = filtered.length;
  const [page, setPage] = usePage(`${JSON.stringify(range)}|${q}|${sortParams.sortBy ?? ''}${sortParams.sortDir ?? ''}`);
  const rows = filtered.slice((page - 1) * pageSize, page * pageSize);

  // Ringkasan atas semua SPK yang cocok dengan pencarian dan filter, bukan hanya halaman ini
  const realisasiTotal = filtered.reduce((s, r) => s + r.realisasi, 0);
  // Anggaran, Sisa anggaran, dan Status hanya tampil bila ada baris yang punya anggaran; ekspor dan cetak tetap lengkap.
  const hasBudget = (semua ?? []).some((r) => r.anggaran !== null);
  const rugi = filtered.filter((r) => r.status === 'Rugi').length;

  const allChecked = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const toggleAll = () =>
    setSelected((prev) => {
      const next = new Map(prev);
      rows.forEach((r) => (allChecked ? next.delete(r.id) : next.set(r.id, r)));
      return next;
    });
  const toggleOne = (row: RealisasiListRow) =>
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(row.id)) next.delete(row.id);
      else next.set(row.id, row);
      return next;
    });

  // Ada yang dicentang: hanya itu. Tidak ada: semua SPK sesuai pencarian dan filter, dari semua halaman.
  const jalankan = async (aksi: (data: RealisasiListRow[]) => void | Promise<void>, gagalMessage = 'Gagal menyiapkan data export.') => {
    setExporting(true);
    setExportError('');
    try {
      await aksi(selected.size > 0 ? [...selected.values()] : filtered);
    } catch {
      setExportError(gagalMessage);
    } finally {
      setExporting(false);
    }
  };
  const handleExcel = () => jalankan((data) => exportRealisasiExcel(data, periode));
  const handlePdf = () => void jalankan((data) => printRealisasiPdf(data, periode), 'Gagal mencetak PDF.');

  const widths = [W.check, W.spk, W.client, ...(hasBudget ? [W.angka] : []), W.angka, ...(hasBudget ? [W.angka, W.status] : [])];
  const iReal = hasBudget ? 4 : 3;
  const colCount = widths.length;
  const P = (i: number, head = false) => pin(widths, i, 2, 0, head);
  const at = (i: number, cls = '', head = false) => ({ className: cn(cls, P(i, head).className), style: P(i, head).style });
  return (
    <div className="flex flex-col">
      <PageTitle title="Realisasi SPK" notice={{ dismissKey: "realisasi-spk-sumber", title: "Sumber data realisasi" }}
        actions={<>
          <ExportExcellButton iconOnly onClick={handleExcel} disabled={exporting || loading || total === 0} />
          <PrintPdfButton onClick={handlePdf} disabled={exporting || loading || total === 0} />
        </>}
      />

      <Notice tone="info" title={`Realisasi = jumlah keluar × harga saat ini.${hasBudget ? '' : ' Anggaran belum tersedia.'}`} dismissKey="realisasi-spk-sumber" className="mb-4" />

      <div className="mb-(--section-gap) grid grid-cols-1 gap-(--section-gap) sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="SPK" value={loading ? undefined : total.toLocaleString('id-ID')} error={error ?? undefined} />
        <StatCard label="Realisasi" value={loading ? undefined : formatRupiah(realisasiTotal)} error={error ?? undefined} />
        {hasBudget && <StatCard label="SPK rugi" value={rugi.toLocaleString('id-ID')} negative={rugi > 0} hint="Melebihi anggaran" />}
      </div>

      <div className="list-card">
        <DataBarangToolbar
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          placeholder="Cari SPK atau klien"
          bulkActions={<>
            {selected.size > 0 && (
              <Button type="button" onClick={() => setSelected(new Map())} variant="outline" size="sm">
                {selected.size} dicentang · Reset
              </Button>
            )}
          </>}
          filter={<FilterToggle open={showFilter} count={activeCount} onToggle={() => setShowFilter((v) => !v)} />}
        />

        {showFilter && (
          <DateFilter
            day={filterDay} month={filterMonth} year={filterYear}
            onDayChange={setFilterDay} onMonthChange={setFilterMonth} onYearChange={setFilterYear}
            onReset={() => { setFilterDay(''); setFilterMonth(''); setFilterYear(''); }}
          />
        )}
        {exportError && (
          <div role="alert" className="mx-4 mt-4 p-3 bg-red-50 border border-red-100 text-red-600 text-sm rounded-lg flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{exportError}</span>
          </div>
        )}

        <ScrollableTable ariaLabel="Tabel realisasi SPK" reserve={96}>
          <table className={cn(TABLE, 'whitespace-nowrap')}>
            <thead className={`${STICKY_HEAD_CLASS} ${THEAD}`}>
              <tr>
                <th scope="col" {...at(0, TH, true)}>
                  <input type="checkbox" checked={allChecked} onChange={toggleAll} disabled={rows.length === 0} aria-label="Centang semua" className={checkboxClass} />
                </th>
                <SortableTh label="No. SPK" sortKey="noSpk" sort={sort} onSort={toggle} {...at(1, TH, true)} />
                <SortableTh label="Klien & proyek" sortKey="client" sort={sort} onSort={toggle} {...at(2, TH, true)} />
                {hasBudget && <th scope="col" {...at(3, cn(TH, 'text-right'), true)}>Anggaran</th>}
                <SortableTh label="Realisasi" sortKey="realisasi" sort={sort} onSort={toggle} align="right" {...at(iReal, TH, true)} />
                {hasBudget && <th scope="col" {...at(5, cn(TH, 'text-right'), true)}>Sisa anggaran</th>}
                {hasBudget && <th scope="col" {...at(6, cn(TH, 'text-center'), true)}>Status</th>}
              </tr>
            </thead>
            <tbody className="text-gray-600">
              {rows.map((r) => (
                <tr
                  key={r.id}
                  tabIndex={rowHref ? 0 : undefined}
                  onClick={rowHref ? (event) => {
                    if ((event.target as Element).closest(ROW_IGNORE)) return;
                    router.push(rowHref(r.id));
                  } : undefined}
                  onKeyDown={rowHref ? (event) => {
                    if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
                    event.preventDefault();
                    router.push(rowHref(r.id));
                  } : undefined}
                  className={cn(TR, 'group', rowHref && 'cursor-pointer', selected.has(r.id) && PIN_TINT)}
                >
                  <td {...at(0, TD)}>
                    <input type="checkbox" checked={selected.has(r.id)} onChange={() => toggleOne(r)} aria-label={`Centang ${r.noSpk}`} className={cn(checkboxClass, 'align-middle', selected.size === 0 && REVEAL)} />
                  </td>
                  <td {...at(1, cn(TD, 'font-mono font-medium text-primary'))}>{r.noSpk}</td>
                  <td {...at(2, cn(TD, 'font-medium text-gray-800 truncate'))}>{r.client}</td>
                  {hasBudget && <td {...at(3, cn(TD, 'text-right tabular-nums'))}>{r.anggaran === null ? '-' : formatRupiah(r.anggaran)}</td>}
                  <td {...at(iReal, cn(TD, 'text-right text-gray-800 tabular-nums'))}>{formatRupiah(r.realisasi)}</td>
                  {hasBudget && <td {...at(5, cn(TD, 'text-right tabular-nums', (r.sisa ?? 0) < 0 && 'text-red-600 font-semibold'))}>{r.sisa === null ? '-' : formatRupiah(r.sisa)}</td>}
                  {hasBudget && <td {...at(6, cn(TD, 'text-center'))}>{statusBadge(r.status)}</td>}
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={colCount} className="px-4 py-12 text-center">
                    {loading ? (
                      <div className="flex items-center justify-center gap-2.5 text-gray-500">
                        <Loader2 className="w-5 h-5 animate-spin text-primary" />
                        <span>Memuat data...</span>
                      </div>
                    ) : error ? (
                      <div className="flex flex-col items-center justify-center gap-2 text-red-500">
                        <AlertCircle className="w-6 h-6" />
                        <span className="font-semibold">{error}</span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-2">
                        <div className="w-12 h-12 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center">
                          <Inbox className="w-6 h-6" />
                        </div>
                        <p className="text-sm font-medium text-gray-700">Data tidak ditemukan.</p>
                        <p className="text-xs text-gray-400">Coba ubah filter tanggal atau kata kunci pencarian.</p>
                      </div>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </ScrollableTable>
        <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />
      </div>
    </div>
  );
}
