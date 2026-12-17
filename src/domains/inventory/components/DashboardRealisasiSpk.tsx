"use client";

import React, { useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AlertCircle, AlertTriangle, FolderKanban, Inbox, Loader2, Wallet } from 'lucide-react';
import { formatRupiah } from '@/domains/ppic/data/dokubah';
import { toDateRange } from '@/domains/inventory/date';
import { SUMBER_DATA_NOTICE, loadRealisasiList, periodeLabel, type RealisasiListRow, type StatusRealisasi } from '@/domains/inventory/components/RealisasiSPK';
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
const W = { check: 40, no: 56, spk: 170, client: 280, angka: 150, status: 130 };
import Notice from "@/shared/components/Notice";
import PageTitle from '@/shared/components/PageTitle';

const PAGE_SIZE = 20;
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
    `realisasi-outbound|${JSON.stringify(range)}`,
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
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // Ringkasan atas semua SPK yang cocok dengan pencarian dan filter, bukan hanya halaman ini
  const realisasiTotal = filtered.reduce((s, r) => s + r.realisasi, 0);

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

  const widths = [W.check, W.no, W.spk, W.client, W.angka, W.angka, W.angka, W.status];
  const P = (i: number, head = false) => pin(widths, i, 3, 0, head);
  const at = (i: number, cls = '', head = false) => ({ className: cn(cls, P(i, head).className), style: P(i, head).style });
  const stat = (icon: React.ReactNode, tint: string, title: string, value: React.ReactNode, sub: string) => (
    <div className="flex items-center gap-3">
      <div className={`w-10 h-10 rounded-lg ${tint} flex items-center justify-center shrink-0`}>{icon}</div>
      <div className="min-w-0">
        <h2 className="text-xs font-semibold text-gray-500">{title}</h2>
        {value}
        <p className="text-xs text-gray-400 mt-0.5">{sub}</p>
      </div>
    </div>
  );

  return (
    <div className="-m-4 md:-m-6 flex flex-col animate-in fade-in duration-500">
      <PageTitle title="Realisasi SPK" description="Ringkasan realisasi biaya dan pemakaian material per SPK." notice={{ dismissKey: "realisasi-spk-sumber", title: "Sumber data realisasi" }}
        actions={<>
          <ExportExcellButton iconOnly onClick={handleExcel} disabled={exporting || loading || total === 0} />
          <PrintPdfButton onClick={handlePdf} disabled={exporting || loading || total === 0} />
        </>}
      />

      <Notice tone="warning" title="Sumber data realisasi" dismissKey="realisasi-spk-sumber" className="mx-6 mt-4">{SUMBER_DATA_NOTICE}</Notice>

      {/* Ringkasan global */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 px-6 py-4 border-b border-gray-100">
        {stat(<FolderKanban className="w-5 h-5" />, 'bg-blue-50 text-blue-600', 'Total SPK Aktif',
          <p className="text-lg font-bold text-gray-900 mt-0.5 tabular-nums">{total.toLocaleString('id-ID')} Proyek</p>, 'Sesuai filter yang aktif')}
        {stat(<Wallet className="w-5 h-5" />, 'bg-emerald-50 text-emerald-600', 'Anggaran vs Realisasi',
          <p className="text-lg font-bold text-gray-900 mt-0.5 tabular-nums">{formatRupiah(realisasiTotal)}</p>, 'Dari anggaran (belum tersedia)')}
        {stat(<AlertTriangle className="w-5 h-5" />, 'bg-amber-50 text-amber-600', 'SPK Rugi (Overbudget)',
          <p className="text-lg font-bold text-gray-400 mt-0.5">-</p>, 'Butuh anggaran dokubah')}
      </div>

      <div className="flex flex-col">
        <DataBarangToolbar
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          placeholder="Cari No. SPK atau klien..."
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
          <div role="alert" className="mx-6 mt-4 p-3 bg-red-50 border border-red-100 text-red-600 text-sm rounded-lg flex items-center gap-2">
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
                <th scope="col" {...at(1, TH, true)}>No</th>
                <SortableTh label="No. SPK" sortKey="noSpk" sort={sort} onSort={toggle} {...at(2, TH, true)} />
                <SortableTh label="Klien & Proyek" sortKey="client" sort={sort} onSort={toggle} {...at(3, TH, true)} />
                <th scope="col" {...at(4, cn(TH, 'text-right'), true)}>Anggaran</th>
                <SortableTh label="Realisasi" sortKey="realisasi" sort={sort} onSort={toggle} align="right" {...at(5, TH, true)} />
                <th scope="col" {...at(6, cn(TH, 'text-right'), true)}>Sisa Anggaran</th>
                <th scope="col" {...at(7, cn(TH, 'text-center'), true)}>Status</th>
              </tr>
            </thead>
            <tbody className="text-gray-600">
              {rows.map((r, i) => (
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
                  <td {...at(1, cn(TD, 'text-gray-500'))}>{(page - 1) * PAGE_SIZE + i + 1}</td>
                  <td {...at(2, cn(TD, 'font-mono font-semibold text-primary'))}>{r.noSpk}</td>
                  <td {...at(3, cn(TD, 'font-medium text-gray-900 truncate'))}>{r.client}</td>
                  <td {...at(4, cn(TD, 'text-right tabular-nums'))}>{r.anggaran === null ? '-' : formatRupiah(r.anggaran)}</td>
                  <td {...at(5, cn(TD, 'text-right font-semibold text-gray-900 tabular-nums'))}>{formatRupiah(r.realisasi)}</td>
                  <td {...at(6, cn(TD, 'text-right tabular-nums', (r.sisa ?? 0) < 0 && 'text-red-600 font-semibold'))}>{r.sisa === null ? '-' : formatRupiah(r.sisa)}</td>
                  <td {...at(7, cn(TD, 'text-center'))}>{statusBadge(r.status)}</td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center">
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
        <Pagination page={page} pageSize={PAGE_SIZE} total={total} onPageChange={setPage} />
      </div>
    </div>
  );
}
