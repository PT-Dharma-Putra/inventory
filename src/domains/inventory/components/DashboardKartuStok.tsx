"use client";

import React, { useState } from 'react';
import { usePageSize } from '@/shared/lib/use-page-size';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import SortableTh, { useSort } from '@/shared/components/SortableTh';
import { Printer, Eye } from 'lucide-react';
import { getStockCard, listItems } from '@/domains/inventory/api';
import type { ItemListRow } from '@/domains/inventory/types';
import { buildKartu, kartuStokPath } from '@/domains/inventory/components/KartuStok';
import { exportDaftarExcel, printDaftarPdf } from '@/domains/inventory/export/stok';
import Pagination from '@/shared/components/Pagination';
import { useApiData } from '@/shared/lib/use-api-data';
import { useDebouncedValue } from '@/shared/lib/use-debounced-value';
import { ExportExcellButton } from '@/shared/components/Tombol';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { pin, PIN_TINT, rowOpen, TABLE, TD, TD_EMPTY, TH, THEAD, TR } from '@/shared/components/table-styles';
import ScrollableTable, { STICKY_HEAD_CLASS } from '@/shared/components/ScrollableTable';
import DataBarangToolbar from './data-barang/DataBarangToolbar';

// Centang baris tersembunyi sampai baris di-hover/fokus; semua tampil begitu ada yang terpilih.
const REVEAL = 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100';
const W = { check: 40, kode: 150, bawaan: 140, material: 260, stok: 130, masuk: 100, keluar: 100, aksi: 150 };
import PageTitle from '@/shared/components/PageTitle';

const checkboxClass = 'w-4 h-4 accent-primary cursor-pointer disabled:cursor-not-allowed';

type PinProps = { className?: string; style?: React.CSSProperties };
function StockMovementCells({ itemId, pinMasuk, pinKeluar }: { itemId: number; pinMasuk: PinProps; pinKeluar: PinProps }) {
  const { data, loading, error, reload } = useApiData(
    () => getStockCard(itemId),
    `kartu-stok-${itemId}`,
    'Gagal memuat total mutasi.',
  );

  if (loading) {
    return <td colSpan={2} className={cn(TD, 'text-center text-gray-400')}>Memuat mutasi...</td>;
  }

  if (error || !data) {
    return (
      <td colSpan={2} className={cn(TD, 'text-center text-red-500')}>
        <button type="button" onClick={reload} title={error} className="hover:underline">
          Gagal memuat · Coba lagi
        </button>
      </td>
    );
  }

  const { totalIn, totalOut } = buildKartu(data);
  return (
    <>
      <td {...pinMasuk} className={cn(TD, 'text-right font-semibold text-green-600', pinMasuk.className)}>{totalIn.toLocaleString('id-ID')}</td>
      <td {...pinKeluar} className={cn(TD, 'text-right font-semibold text-red-600', pinKeluar.className)}>{totalOut.toLocaleString('id-ID')}</td>
    </>
  );
}

export default function KartuStok() {
  const pageSize = usePageSize();
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearch = useDebouncedValue(searchQuery);
  const router = useRouter();
  const { sort, toggle, params: sortParams } = useSort();
  const [selected, setSelected] = useState<Map<number, ItemListRow>>(new Map());
  const [printError, setPrintError] = useState("");

  const filterKey = JSON.stringify([debouncedSearch, sortParams]);
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const page = pageState.key === filterKey ? pageState.page : 1;
  const setPage = (next: number) => setPageState({ key: filterKey, page: next });

  const { data: loaded, loading, error } = useApiData(
    () => listItems({ page, pageSize: pageSize, search: debouncedSearch || undefined, ...sortParams }),
    `${filterKey}|${page}`,
    "Gagal memuat data barang.",
  );
  const rows = loaded?.rows ?? [];
  const total = loaded?.total ?? 0;

  const allChecked = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const rowsToExport = selected.size > 0 ? [...selected.values()] : rows;

  const toggleOne = (item: ItemListRow) =>
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(item.id)) next.delete(item.id);
      else next.set(item.id, item);
      return next;
    });

  const toggleAll = () =>
    setSelected((prev) => {
      const next = new Map(prev);
      rows.forEach((r) => (allChecked ? next.delete(r.id) : next.set(r.id, r)));
      return next;
    });

  const handlePrint = () => {
    setPrintError("");
    printDaftarPdf(rowsToExport).catch((err) => setPrintError(err instanceof Error ? err.message : "Gagal mencetak PDF."));
  };

  const widths = [W.check, W.kode, W.bawaan, W.material, W.stok, W.masuk, W.keluar, W.aksi];
  const P = (i: number, head = false) => pin(widths, i, 2, 1, head);
  const at = (i: number, cls = '', head = false) => ({ className: cn(cls, P(i, head).className), style: P(i, head).style });

  return (
    <div className="flex flex-col animate-in fade-in duration-500">
      <PageTitle title="Kartu stok" description="Riwayat masuk dan keluar tiap barang, terisi otomatis dari transaksi." />

      <div className="list-card">
        <DataBarangToolbar
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          bulkActions={<>
            {selected.size > 0 && (
              <Button type="button" onClick={() => setSelected(new Map())} variant="link" size="sm">
                {selected.size} dicentang · Reset
              </Button>
            )}
            <ExportExcellButton iconOnly onClick={() => exportDaftarExcel(rowsToExport)} />
            <Button type="button" size="lg" onClick={handlePrint} disabled={rowsToExport.length === 0} title="Print Data ke PDF" variant={selected.size > 0 ? 'outline' : 'ghost'} className="flex items-center gap-2">
              <Printer className="w-4 h-4" />
              <span className="hidden sm:inline">Cetak PDF</span>
            </Button>
          </>}
        />

        {printError && <p role="alert" className="px-4 py-2 text-sm text-red-600 border-b border-gray-100">{printError}</p>}

        <ScrollableTable ariaLabel="Tabel kartu stok" reserve={96}>
          <table className={cn(TABLE, 'whitespace-nowrap')}>
            <thead className={`${STICKY_HEAD_CLASS} ${THEAD}`}>
              <tr>
                <th scope="col" {...at(0, TH, true)}>
                  <input type="checkbox" checked={allChecked} onChange={toggleAll} disabled={rows.length === 0} aria-label="Centang semua" className={checkboxClass} />
                </th>
                <SortableTh label="Kode Barang" sortKey="code" sort={sort} onSort={toggle} {...at(1, TH, true)} />
                <th scope="col" {...at(2, TH, true)}>Kode Bawaan</th>
                <SortableTh label="Material" sortKey="name" sort={sort} onSort={toggle} {...at(3, TH, true)} />
                <SortableTh label="Stok Saat Ini" sortKey="stock" sort={sort} onSort={toggle} align="right" {...at(4, cn(TH, 'text-right'), true)} />
                <th scope="col" {...at(5, cn(TH, 'text-right'), true)}>Masuk</th>
                <th scope="col" {...at(6, cn(TH, 'text-right'), true)}>Keluar</th>
                <th scope="col" {...at(7, cn(TH, 'text-center'), true)}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={8} className={TD_EMPTY}>Memuat data...</td></tr>}
              {!loading && error && <tr><td colSpan={8} className="px-4 py-10 text-center text-red-500">{error}</td></tr>}
              {!loading && !error && rows.map((item) => (
                <tr key={item.id} {...rowOpen(() => router.push(kartuStokPath(item.id)))} className={cn(TR, 'group cursor-pointer', selected.has(item.id) && PIN_TINT)}>
                  <td {...at(0, TD)}>
                    <input type="checkbox" checked={selected.has(item.id)} onChange={() => toggleOne(item)} aria-label={`Centang ${item.name}`} className={cn(checkboxClass, selected.size === 0 && REVEAL)} />
                  </td>
                  <td {...at(1, cn(TD, 'font-mono text-xs text-gray-700'))}>{item.code ?? '-'}</td>
                  <td {...at(2, cn(TD, 'font-mono text-xs text-gray-500'))}>{item.externalCode ?? '-'}</td>
                  <td {...at(3, cn(TD, 'font-medium text-gray-800 truncate'))}>{item.name}</td>
                  <td {...at(4, cn(TD, 'text-right text-gray-800'))}>
                    {item.stock.toLocaleString('id-ID')} <span className="text-xs font-normal text-gray-500">{item.unit}</span>
                  </td>
                  <StockMovementCells itemId={item.id} pinMasuk={at(5)} pinKeluar={at(6)} />
                  <td {...at(7, cn(TD, 'text-center'))}>
                    <Link
                      href={kartuStokPath(item.id)}
                      className="inline-flex items-center gap-1.5 text-primary font-medium text-xs bg-primary-tint hover:bg-primary/10 px-2.5 py-1.5 rounded border border-primary/20 transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" /> View Detail
                    </Link>
                  </td>
                </tr>
              ))}
              {!loading && !error && rows.length === 0 && (
                <tr><td colSpan={8} className="px-4 py-10 text-center text-gray-400 italic">Barang tidak ditemukan.</td></tr>
              )}
            </tbody>
          </table>
        </ScrollableTable>

        <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />
      </div>
    </div>
  );
}
