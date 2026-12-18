"use client";

import React, { useState } from 'react';
import { ChevronRight, Plus } from 'lucide-react';
import Link from 'next/link';
import { LazyLineTable } from '@/shared/components/LineTable';
import { usePathname, useRouter } from 'next/navigation';
import { gudangBasePath } from '../base-path';
import { getStockOpname, listStockOpname, openStockOpname, submitStockOpname } from '@/domains/inventory/api';
import type { StockOpnameStatus } from '@/domains/inventory/types';
import { ApiError } from '@/shared/lib/api-client';
import { useApiData } from '@/shared/lib/use-api-data';
import { fetchAllPagesResult } from '@/shared/lib/fetch-all';
import { mapConcurrent } from '@/shared/lib/map-concurrent';
import { useSelection } from '@/shared/lib/use-selection';
import SortableTh, { useSort } from '@/shared/components/SortableTh';
import DateFilter from '@/shared/components/DateFilter';
import ScrollableTable, { STICKY_HEAD_CLASS } from '@/shared/components/ScrollableTable';
import SelectAllCheckbox from '@/shared/components/SelectAllCheckbox';
import Pagination from '@/shared/components/Pagination';
import Notice from '@/shared/components/Notice';
import { usePageSize } from '@/shared/lib/use-page-size';
import { useClampPage, usePage } from '@/shared/lib/use-page';
import SelectionBanner from '@/shared/components/SelectionBanner';
import Modal from '@/shared/components/Modal';
import RowActions from '@/shared/components/RowActions';
import ActionIcon from '@/shared/components/ActionIcon';
import { ExportExcellButton } from '@/shared/components/Tombol';
import { useCan } from '@/domains/auth/user-context';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { pin, PIN_TINT, PIN_ZEBRA, ROW_IGNORE, TABLE, TD, TD_EMPTY, TH, THEAD, TR } from '@/shared/components/table-styles';
import SelectField from '@/shared/components/SelectField';
import { LABEL } from '@/shared/components/form-styles';
import DataBarangToolbar, { FilterToggle } from './data-barang/DataBarangToolbar';

// Centang baris tersembunyi sampai baris di-hover/fokus; semua tampil begitu ada yang terpilih.
const REVEAL = 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100';
const W = { check: 40, chevron: 32, periode: 240, status: 140, progress: 140, aksi: 72 };
import PageTitle from '@/shared/components/PageTitle';

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const periodeLabel = (month: number, year: number) => `Stok Opname ${BULAN[month - 1]} ${year}`;
const STATUS_LABEL: Record<StockOpnameStatus, string> = { OPEN: 'Open', SUBMITTED: 'Disubmit', POSTED: 'Diposting' };

type Props = { basePath: string; mode: 'gudang' | 'ppic' };

export function StockOpnameList({ basePath, mode }: Props) {
  const router = useRouter();
  const canOpen = useCan('stock-opname.open');
  const { sort, toggle, params: sortParams } = useSort();
  const [showFilter, setShowFilter] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterDay, setFilterDay] = useState("");
  const [filterMonth, setFilterMonth] = useState("");
  const [filterYear, setFilterYear] = useState("");
  const activeDateFilters = [filterMonth, filterYear].filter(Boolean).length;

  const [actionError, setActionError] = useState('');
  const [showOpen, setShowOpen] = useState(false);
  const [openMonth, setOpenMonth] = useState(String(new Date().getMonth() + 1));
  const [openYear, setOpenYear] = useState(String(new Date().getFullYear()));
  const [opening, setOpening] = useState(false);
  const [closingRow, setClosingRow] = useState<{ id: number; month: number; year: number } | null>(null);
  const [closing, setClosing] = useState(false);
  const [closeError, setCloseError] = useState('');

  const filterKey = JSON.stringify([searchQuery, filterMonth, filterYear, sortParams]);
  const selection = useSelection<{ id: number }>();
  const pageSize = usePageSize();
  const [page, setPage] = usePage(filterKey);
  const listParams = { search: searchQuery || undefined, month: filterMonth ? Number(filterMonth) : undefined, year: filterYear ? Number(filterYear) : undefined, ...sortParams };
  const { data: result, loading, error, reload } = useApiData(
    () => listStockOpname({ page, pageSize, ...listParams }),
    `${filterKey}|${page}`,
    'Gagal memuat data stok opname.',
  );
  const rows = result?.rows ?? [];
  const total = result?.total ?? 0;
  useClampPage(page, total, pageSize, setPage);
  const allSelected = selection.allSelected(rows);

  const handleExportExcel = async () => {
    if (loading || rows.length === 0) return;
    setActionError("");
    try {
      const XLSX = await import("xlsx");
      const ids = selection.size > 0 ? [...selection.map.keys()] : (await fetchAllPagesResult((p, size) => listStockOpname({ page: p, pageSize: size, ...listParams }))).rows.map((row) => row.id);
      const details = await mapConcurrent(ids, 4, (id) => getStockOpname(id));
      const headers = ["No", "Kode Barang", "Nama Barang", "Satuan", "Kategori", "Status", "Jumlah di Sistem", "Jumlah Fisik", "Selisih", "Keterangan"];
      const workbook = XLSX.utils.book_new();
      for (const detailData of details) {
        const dataRows = detailData.lines.map((line, index) => [
          index + 1,
          line.itemCode ?? "-",
          line.itemName,
          line.unit,
          line.category,
          STATUS_LABEL[detailData.status],
          line.systemQty ?? "-",
          line.physicalQty ?? "-",
          line.difference ?? "-",
          line.note ?? "-",
        ]);
        const worksheet = XLSX.utils.aoa_to_sheet([headers, ...dataRows]);
        worksheet["!cols"] = [{ wch: 6 }, { wch: 18 }, { wch: 30 }, { wch: 12 }, { wch: 20 }, { wch: 12 }, { wch: 20 }, { wch: 16 }, { wch: 12 }, { wch: 30 }];
        XLSX.utils.book_append_sheet(workbook, worksheet, `Opname ${detailData.month}-${detailData.year} #${detailData.id}`);
      }
      const first = details[0];
      XLSX.writeFile(workbook, details.length === 1 ? `Stok_Opname_Bulan_${first.month}_${first.year}.xlsx` : "Stok_Opname.xlsx");
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Gagal mengekspor data stok opname.");
    }
  };

  const handleOpen = async () => {
    if (opening) return;
    setOpening(true);
    setActionError('');
    try {
      const detail = await openStockOpname({ month: Number(openMonth), year: Number(openYear) });
      setShowOpen(false);
      router.push(`${basePath}/transaksi/stock-opname/${detail.id}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        try {
          const existing = await listStockOpname({ month: Number(openMonth), year: Number(openYear), page: 1, pageSize: 1 });
          if (existing.rows[0]) {
            setShowOpen(false);
            router.push(`${basePath}/transaksi/stock-opname/${existing.rows[0].id}`);
            return;
          }
        } catch {
          // fall through to reload the list below
        }
        setActionError('Opname untuk periode ini sudah ada. Muat ulang daftar untuk membukanya.');
        reload();
      } else {
        setActionError(err instanceof ApiError ? err.message : 'Gagal membuka periode stok opname.');
      }
    } finally {
      setOpening(false);
    }
  };

  const handleCloseSession = async () => {
    if (!closingRow || closing) return;
    setClosing(true);
    setCloseError('');
    try {
      await submitStockOpname(closingRow.id);
      setClosingRow(null);
      reload();
    } catch (err) {
      setCloseError(err instanceof ApiError ? err.message : 'Gagal menutup sesi stok opname.');
    } finally {
      setClosing(false);
    }
  };

  const actionHref = (id: number, status: StockOpnameStatus | undefined) =>
    mode === 'gudang' && status === 'OPEN' ? `${basePath}/transaksi/stock-opname/isi/${id}` : `${basePath}/transaksi/stock-opname/${id}`;

  const widths = [W.check, W.chevron, W.periode, W.status, W.progress, W.aksi];
  const P = (i: number, head = false) => pin(widths, i, 3, 1, head);
  // Opname yang barisnya dibuka di tabel; baris dimuat dari detail saat dibuka.
  const [expanded, setExpanded] = useState<Set<number>>(() => new Set());
  const toggleOpen = (id: number, to?: boolean) => setExpanded((prev) => {
    const next = new Set(prev);
    if (to ?? !next.has(id)) next.add(id); else next.delete(id);
    return next;
  });
  const at = (i: number, cls = '', head = false) => ({ className: cn(cls, P(i, head).className), style: P(i, head).style });

  return (
    <div className="flex flex-col animate-in fade-in duration-500">
      <PageTitle title="Stock opname" notice={{ dismissKey: 'stock-opname-alur', title: 'Alur stock opname' }}
        actions={<>
          <ExportExcellButton iconOnly onClick={handleExportExcel} disabled={loading || rows.length === 0} />
          {mode === 'ppic' && canOpen && (
            <Button type="button" size="lg" onClick={() => setShowOpen(true)} className="flex items-center justify-center gap-2 shrink-0">
              <Plus className="w-4 h-4" /><span>Buka periode</span>
            </Button>
          )}
        </>}
      />

      <Notice tone="info" title="Alur stock opname" dismissKey="stock-opname-alur" className="mb-4">
        {mode === 'ppic' ? 'Buka periode opname dan pantau pengisian Gudang.' : 'Isi jumlah fisik untuk opname yang dibuka PPIC.'}
      </Notice>

      <div className="list-card">
        <DataBarangToolbar
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          placeholder="Cari periode"
          filter={<FilterToggle open={showFilter} count={activeDateFilters} onToggle={() => setShowFilter((v) => !v)} />}
        />

        {showFilter && <DateFilter day={filterDay} month={filterMonth} year={filterYear} onDayChange={setFilterDay} onMonthChange={setFilterMonth} onYearChange={setFilterYear} onReset={() => { setFilterDay(''); setFilterMonth(''); setFilterYear(''); }} showDay={false} />}
        <SelectionBanner count={selection.size} onClear={selection.clear} className="mx-4" />
        {(actionError || (error && !loading)) && <p role="alert" className="px-4 pt-3 text-sm text-red-500">{actionError || error}</p>}

        <ScrollableTable ariaLabel="Tabel stok opname" reserve={40}>
          <table className={cn(TABLE, 'whitespace-nowrap')}>
            <thead className={`${STICKY_HEAD_CLASS} ${THEAD}`}>
              <tr>
                <th scope="col" {...at(0, cn(TH, 'print:hidden'), true)}>
                  <SelectAllCheckbox ariaLabel="Pilih semua stok opname" checked={allSelected} indeterminate={rows.some((row) => selection.isSelected(row.id))} onChange={() => selection.toggleMany(rows)} className="w-4 h-4 accent-primary cursor-pointer" />
                </th>
                <th scope="col" {...at(1, cn(TH, 'px-1'), true)} />
                <SortableTh label='Periode Stock Opname' sortKey='period' sort={sort} onSort={toggle} {...at(2, TH, true)} />
                <th scope="col" {...at(3, TH, true)}>Status</th>
                <th scope="col" {...at(4, TH, true)}>Progress</th>
                <th scope="col" {...at(5, cn(TH, 'text-center'), true)}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={6} className={TD_EMPTY}>Memuat data...</td></tr>}
              {!loading && error && <tr><td colSpan={6} className="px-4 py-10 text-center text-red-500">{error}</td></tr>}
              {!loading && !error && rows.map((item, rowIndex) => {
                const terbuka = expanded.has(item.id);
                const warna = terbuka || selection.isSelected(item.id) ? PIN_TINT : rowIndex % 2 === 1 ? PIN_ZEBRA : undefined;
                return (
                <React.Fragment key={item.id}>
                <tr
                  tabIndex={0}
                  aria-expanded={terbuka}
                  className={cn(TR, 'group cursor-pointer', warna)}
                  onClick={(event) => { if (!(event.target as Element).closest(ROW_IGNORE)) toggleOpen(item.id); }}
                  onKeyDown={(event) => {
                    if (event.target !== event.currentTarget) return;
                    if (event.key === 'ArrowRight') toggleOpen(item.id, true);
                    else if (event.key === 'ArrowLeft') toggleOpen(item.id, false);
                    else if (event.key === 'Enter' || event.key === ' ') toggleOpen(item.id);
                    else return;
                    event.preventDefault();
                  }}
                >
                  <td {...at(0, cn(TD, 'print:hidden'))}>
                    <input type="checkbox" aria-label={`Pilih ${periodeLabel(item.month, item.year)} #${item.id}`} checked={selection.isSelected(item.id)} onChange={() => selection.toggle(item)} className={cn('w-4 h-4 accent-primary cursor-pointer', selection.size === 0 && REVEAL)} />
                  </td>
                  <td {...at(1, cn(TD, 'px-1 text-center'))}>
                    <button type="button" onClick={() => toggleOpen(item.id)} aria-expanded={terbuka} aria-label={`${terbuka ? 'Tutup' : 'Buka'} barang ${periodeLabel(item.month, item.year)}`} className="p-0.5 rounded text-gray-500 hover:text-gray-900 hover:bg-gray-200/60">
                      <ChevronRight className={cn('w-4 h-4 transition-transform', terbuka && 'rotate-90')} />
                    </button>
                  </td>
                  <td {...at(2, TD)}>
                    <Link href={actionHref(item.id, item.status)} className="font-semibold text-primary hover:underline">{periodeLabel(item.month, item.year)}</Link>
                  </td>
                  <td {...at(3, TD)}>{item.status ? STATUS_LABEL[item.status] : '-'}</td>
                  <td {...at(4, TD)}>{item.progress ? `${item.progress.filled} / ${item.progress.total}` : '-'}</td>
                  <td {...at(5, cn(TD, 'text-center'))}>
                    <div className="flex items-center justify-center">
                      <RowActions label={`Aksi stok opname ${item.id}`} items={[
                        { key: 'detail', label: mode === 'gudang' && item.status === 'OPEN' ? 'Isi Opname' : 'Detail', href: actionHref(item.id, item.status), icon: <ActionIcon action={mode === 'gudang' && item.status === 'OPEN' ? 'edit' : 'detail'} /> },
                        { key: 'close', label: 'Tutup Sesi', icon: <ActionIcon action="close" />, onClick: () => { setCloseError(''); setClosingRow(item); }, hidden: !(mode === 'ppic' && canOpen && item.status === 'OPEN') },
                      ]} />
                    </div>
                  </td>
                </tr>
                {terbuka && (
                  <tr className={cn('border-b border-gray-100', warna)}>
                    <td colSpan={6} className="p-0">
                      <div className="py-2 pl-14 pr-6">
                        <LazyLineTable
                          cacheKey={`stock-opname|${item.id}`}
                          load={async () => (await getStockOpname(item.id)).lines}
                          columns={[
                            { label: 'Kode', render: (l) => <span className="font-mono text-xs text-gray-500">{l.itemCode ?? '-'}</span> },
                            { label: 'Barang', render: (l) => l.itemName },
                            { label: 'Sistem', align: 'right', render: (l) => l.systemQty ?? '-' },
                            { label: 'Fisik', align: 'right', render: (l) => l.physicalQty ?? '-' },
                            { label: 'Selisih', align: 'right', render: (l) => l.difference ?? '-' },
                          ]}
                        />
                      </div>
                    </td>
                  </tr>
                )}
                </React.Fragment>
                );
              })}
              {!loading && !error && rows.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-gray-400 italic">Data tidak ditemukan untuk filter tersebut.</td></tr>}
            </tbody>
          </table>
        </ScrollableTable>
        <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />
      </div>

      {showOpen && (
        <Modal title="Buka Periode Stok Opname" onClose={() => { if (!opening) setShowOpen(false); }} footer={<>
          <Button type="button" disabled={opening} onClick={() => setShowOpen(false)} variant="outline">Batal</Button>
          <Button type="button" disabled={opening} onClick={() => void handleOpen()}>{opening ? 'Membuka...' : 'Buka Periode'}</Button>
        </>}>
          <p className="mb-4 text-sm text-gray-700">Satu bulan hanya boleh punya satu stok opname. Gudang akan mengisi jumlah fisik setelah periode dibuka.</p>
          <div className="flex gap-3">
            <div className="flex-1">
              <span className={LABEL}>Bulan</span>
              <SelectField aria-label="Bulan opname" value={openMonth} onValueChange={setOpenMonth} className="h-10 w-full" options={BULAN.map((b, i) => ({ value: String(i + 1), label: b }))} />
            </div>
            <div className="flex-1">
              <span className={LABEL}>Tahun</span>
              <SelectField aria-label="Tahun opname" value={openYear} onValueChange={setOpenYear} className="h-10 w-full" options={[new Date().getFullYear() - 1, new Date().getFullYear(), new Date().getFullYear() + 1].map((y) => ({ value: String(y), label: String(y) }))} />
            </div>
          </div>
          {actionError && <p role="alert" className="mt-3 text-sm text-red-600">{actionError}</p>}
        </Modal>
      )}
      {closingRow && (
        <Modal title="Tutup Sesi Stok Opname?" onClose={() => { if (!closing) setClosingRow(null); }} footer={<>
          <Button type="button" disabled={closing} onClick={() => setClosingRow(null)} variant="outline">Batal</Button>
          <Button type="button" disabled={closing} onClick={() => void handleCloseSession()}>{closing ? 'Menutup...' : 'Ya, Tutup Sesi'}</Button>
        </>}>
          <p className="text-sm text-gray-700">Tutup sesi {periodeLabel(closingRow.month, closingRow.year)}? Gudang tidak bisa lagi mengisi jumlah fisik setelah sesi ditutup.</p>
          <p className="mt-2 text-sm text-gray-500">Stok sistem belum berubah. Selisih diproses lewat pemutihan.</p>
          {closeError && <p role="alert" className="mt-3 text-sm text-red-600">{closeError}</p>}
        </Modal>
      )}
    </div>
  );
}

export default function StockOpnameMasterGudang() {
  return <StockOpnameList basePath={gudangBasePath(usePathname())} mode="gudang" />;
}
