"use client";

import { useSavedRow } from "@/shared/hooks/useSavedRow";
import SkeletonRows from '@/shared/components/SkeletonRows';
import { useCan } from '@/domains/auth/user-context';
import { useDisableGlobalScan } from "@/domains/auth/global-scan";
import { useState } from 'react';
import { Plus, Printer, X } from 'lucide-react';
import { createInboundScanBatch, type InboundScanBatchInput, getItem, listInbound } from '@/domains/inventory/api';
import type { InboundRow } from '@/domains/inventory/types';
import { currentMonthFilter, toDateRange } from '@/domains/inventory/date';
import { downloadCsv } from '@/shared/lib/csv';
import { useApiData } from '@/shared/lib/use-api-data';
import { fetchAllPagesResult } from '@/shared/lib/fetch-all';
import ScrollableTable, { STICKY_HEAD_CLASS } from '@/shared/components/ScrollableTable';
import Pagination from '@/shared/components/Pagination';
import { usePageSize } from '@/shared/lib/use-page-size';
import { useClampPage, usePage } from '@/shared/lib/use-page';
import { toast } from 'sonner';
import SortableTh, { useSort } from '@/shared/components/SortableTh';
import { useDebouncedValue } from '@/shared/lib/use-debounced-value';
import { useSelection } from '@/shared/lib/use-selection';
import DateFilter from '@/shared/components/DateFilter';
import SelectionBanner from '@/shared/components/SelectionBanner';
import SelectAllCheckbox from '@/shared/components/SelectAllCheckbox';
import { BadgeDibatalkan, InfoPembatalan } from './BatalkanTransaksi';
import FormBarangMasukModal from './barang-masuk/FormBarangMasukModal';
import { cetakFormulir, dokumenFormulir, lembarFormulir, lembarPerHalaman, tabelMaterial, type KopFormulir } from '@/domains/inventory/print-formulir';
import { escapeHtml } from '@/shared/lib/escape-html';
import { formatDate } from '@/shared/lib/format-date';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { CARD, pin, ROW_IGNORE, TABLE, TD, TH, THEAD, TR } from '@/shared/components/table-styles';
import DetailSheet from '@/shared/components/DetailSheet';
import { useDetailParam } from "@/shared/hooks/useDetailParam";
import { ExportExcellButton } from '@/shared/components/Tombol';
import DataBarangToolbar, { FilterToggle } from './data-barang/DataBarangToolbar';

// Centang baris tersembunyi sampai baris di-hover/fokus; semua tampil begitu ada yang terpilih.
const REVEAL = 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100';
const W = { check: 40, info: 240, tanggal: 120, po: 140, spk: 140, supplier: 180, qty: 140 };
import PageTitle from '@/shared/components/PageTitle';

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
  useDisableGlobalScan(); // halaman ini menangani scan sendiri
  const canCreate = useCan('inbound.create');
  const { sort, toggle, params: sortParams } = useSort();
  const [showFilter, setShowFilter] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearch = useDebouncedValue(searchQuery);
  const [filterDay, setFilterDay] = useState("");
  const [filterMonth, setFilterMonth] = useState(() => currentMonthFilter().month);
  const [filterYear, setFilterYear] = useState(() => currentMonthFilter().year);
  const jumlahFilterAktif = [filterDay, filterMonth, filterYear].filter(Boolean).length;

  const [isModalOpen, setIsModalOpen] = useState(false);

  const [printing, setPrinting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  // Baris yang detailnya terbuka di panel kanan (dari data baris daftar, tanpa panggilan API).
  const { detailNo: detailId, show: setDetailId } = useDetailParam();

  const dateRange = toDateRange(filterDay, filterMonth, filterYear);

  const filterKey = JSON.stringify([debouncedSearch, filterDay, filterMonth, filterYear, sortParams]);
  // Pilihan bertahan lintas pencarian/filter/urutan; hilang saat layar ditutup.
  const selection = useSelection<InboundRow>();
  // Satu halaman dari server; cetak, ekspor, dan "pilih semua" mengambil semua baris terfilter saat diklik.
  const pageSize = usePageSize();
  const [page, setPage] = usePage(filterKey);
  const savedRows = useSavedRow();
  const { data: result, loading, error, reload } = useApiData(
    () => listInbound({ page, pageSize, search: debouncedSearch || undefined, ...dateRange, ...sortParams }),
    `${filterKey}|${page}`,
    'Gagal memuat data barang masuk.',
  );
  const rows = result?.rows ?? [];
  const total = result?.total ?? 0;
  useClampPage(page, total, pageSize, setPage);
  const fetchAllFiltered = async () => {
    const all = await fetchAllPagesResult((p, size) => listInbound({ page: p, pageSize: size, search: debouncedSearch || undefined, ...dateRange, ...sortParams }));
    return all.rows;
  };
  const [selectingAll, setSelectingAll] = useState(false);
  const selectAllResults = async () => {
    setSelectingAll(true);
    try {
      const all = await fetchAllFiltered();
      selection.setMap((prev) => { const next = new Map(prev); all.forEach((r) => next.set(r.id, r)); return next; });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Gagal mengambil semua hasil.");
    } finally {
      setSelectingAll(false);
    }
  };

  const allChecked = selection.allSelected(rows);

  // Ekspor CSV untuk semua baris terfilter.
  const handleExportCsv = async () => {
    const toastId = toast.loading(`Menyiapkan ${total.toLocaleString('id-ID')} baris…`);
    let all: InboundRow[];
    try { all = await fetchAllFiltered(); } catch (err) { toast.error(err instanceof Error ? err.message : 'Gagal menyiapkan ekspor.', { id: toastId }); return; }
    toast.dismiss(toastId);
    downloadCsv('Data_Barang_Masuk.csv', [
      ['No', 'Tanggal', 'Nomor PO', 'No. SPK', 'Kode Barang', 'Nama Barang', 'Supplier', 'Jumlah Kedatangan', 'Jumlah Rekap'],
      ...all.map((r, i) => [i + 1, formatDate(r.date), r.referenceNo ?? '', r.spk ?? '', r.itemCode ?? '', r.itemName, namaSupplier(r, ''), r.qtyArrived, r.qtyPurchased ?? '']),
    ]);
  };

  // Cetak: baris yang dicentang, atau semua baris terfilter bila tidak ada yang dicentang.
  // Satu formulir per baris; satuan diambil dari data barang.
  const printSelected = async () => {
    if (printing) return;
    if (selection.size === 0 && rows.length === 0) return;

    setPrinting(true);
    setActionError("");
    try {
      const sumber = selection.size > 0 ? selection.rows : await fetchAllFiltered();
      if (sumber.length === 0) return;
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
    savedRows.flash(saved.items.map((row) => row.id));
    if (cetakSetelah && saved.items.length > 0) {
      try {
        await cetakBarangMasuk(saved.items);
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "Gagal menyiapkan dokumen cetak.");
      }
    }
  };

  const detailIndex = detailId === null ? -1 : rows.findIndex((r) => r.id === detailId);
  const detailRow = detailIndex >= 0 ? rows[detailIndex] : null;
  const widths = [W.check, W.info, W.tanggal, W.po, W.spk, W.supplier, W.qty, W.qty];
  const P = (i: number, head = false) => pin(widths, i, 2, 0, head);
  const at = (i: number, cls = '', head = false) => ({ className: cn(cls, P(i, head).className), style: P(i, head).style });
  const baris = (item: InboundRow) => (event: React.MouseEvent) => {
    if (!event.currentTarget.contains(event.target as Node) || (event.target as Element).closest(ROW_IGNORE)) return;
    setDetailId(item.id);
  };

  return (
    <div className="flex flex-col">
      <PageTitle title="Barang masuk"
        actions={<>
          {canCreate && (
            <Button type="button" size="lg" onClick={openModal}>
              <Plus className="w-4 h-4" />
              <span>Tambah</span>
            </Button>
          )}
        </>}
      />

      {notice && <p role="status" className="mb-4 p-3 bg-green-50 text-green-700 text-sm rounded-lg">{notice}</p>}

      {actionError && (
        <div role="alert" className="mb-4 flex items-center justify-between gap-3 p-3 bg-red-50 text-red-600 text-sm rounded-lg">
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError("")} aria-label="Tutup pesan cetak"><X className="w-4 h-4" /></button>
        </div>
      )}

      <div className="list-card">
        <DataBarangToolbar tableId="inventory.barang-masuk"
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          placeholder="Cari barang atau supplier"
          bulkActions={<>
            <Button type="button" size="lg" variant={selection.size > 0 ? 'outline' : 'ghost'} onClick={printSelected} disabled={printing || (selection.size === 0 && (loading || !!error || rows.length === 0))}>
              <Printer className="w-4 h-4" />
              <span>{printing ? "Menyiapkan cetak..." : "Cetak"}</span>
            </Button>
            <ExportExcellButton iconOnly label="Export" onClick={handleExportCsv} />
          </>}
          filter={<FilterToggle open={showFilter} count={jumlahFilterAktif} onToggle={() => setShowFilter((v) => !v)} />}
        />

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

        <SelectionBanner count={selection.size} onClear={selection.clear} className="mx-4" selectAll={{ total, onSelectAll: selectAllResults, busy: selectingAll }} />

        <ScrollableTable tableId="inventory.barang-masuk" ariaLabel="Tabel barang masuk" reserve={40}>
          <table className={cn(TABLE, 'whitespace-nowrap', CARD.table)} data-cards>
            <thead className={`${STICKY_HEAD_CLASS} ${THEAD} ${CARD.thead}`}>
              <tr className={CARD.headRow}>
                <th scope="col" {...at(0, cn(TH, CARD.thSort), true)}>
                  <SelectAllCheckbox
                    ariaLabel="Centang semua baris"
                    checked={allChecked}
                    indeterminate={rows.some((row) => selection.isSelected(row.id))}
                    onChange={() => selection.toggleMany(rows)}
                    disabled={loading || !!error || rows.length === 0}
                    className="w-4 h-4 accent-primary"
                  />
                </th>
                <SortableTh label="Informasi barang" sortKey="itemName" sort={sort} onSort={toggle} {...at(1, cn(TH, CARD.thSort), true)} />
                <SortableTh label="Tanggal" sortKey="date" sort={sort} onSort={toggle} {...at(2, cn(TH, CARD.thSort), true)} />
                <SortableTh label="Nomor PO" sortKey="referenceNo" sort={sort} onSort={toggle} {...at(3, cn(TH, CARD.thSort), true)} />
                <th scope="col" {...at(4, cn(TH, CARD.th), true)}>No. SPK</th>
                <th scope="col" {...at(5, cn(TH, CARD.th), true)}>Supplier</th>
                <th scope="col" {...at(6, cn(TH, 'text-center', CARD.th), true)}>Jumlah kedatangan</th>
                <th scope="col" {...at(7, cn(TH, 'text-center', CARD.th), true)}>Jumlah rekap</th>
              </tr>
            </thead>
            <tbody className={CARD.tbody}>
              {loading && (
                <SkeletonRows cols={8} label="Memuat data..." cards />
              )}
              {!loading && error && (
                <tr className={CARD.full}><td colSpan={8} className={cn("px-4 py-10 text-center text-red-500", CARD.full)}>{error}</td></tr>
              )}
              {!loading && !error && rows.map((item) => (
                <tr
                  key={item.id}
                  className={cn(TR, CARD.tr, CARD.trExpand, 'group cursor-pointer', savedRows.rowClass(item.id), item.id === detailId && 'bg-primary-tint [--pin-bg:var(--primary-tint)] shadow-[inset_3px_0_0_var(--primary)]')}
                  tabIndex={0}
                  onClick={baris(item)}
                  onKeyDown={(event) => {
                    if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
                    event.preventDefault();
                    setDetailId(item.id);
                  }}
                >
                  <td {...at(0, cn(TD, CARD.expand))}>
                    <input type="checkbox" aria-label={`Centang ${item.itemName}`} checked={selection.isSelected(item.id)} onChange={() => selection.toggle(item)} className={cn('w-4 h-4 accent-primary', selection.size === 0 && REVEAL)} />
                  </td>
                  <td data-label="Informasi barang" {...at(1, cn(TD, CARD.td, CARD.title))}>
                    <div className="flex flex-col">
                      <span className="font-medium text-gray-800 truncate">{item.itemName}</span>
                      <span className="text-xs font-mono text-gray-500 mt-0.5">{item.itemCode ?? '-'}</span>
                      <BadgeDibatalkan row={item} />
                    </div>
                  </td>
                  <td data-label="Tanggal" {...at(2, cn(TD, 'text-gray-500', CARD.td))}>{formatDate(item.date)}</td>
                  <td data-label="Nomor PO" {...at(3, cn(TD, 'text-gray-500', CARD.td))}>{item.referenceNo ?? '-'}</td>
                  <td data-label="No. SPK" {...at(4, cn(TD, 'text-gray-500', CARD.td))}>{item.spk || '-'}</td>
                  <td data-label="Supplier" {...at(5, cn(TD, 'text-gray-600', CARD.td))}>{item.supplierName ?? '-'}</td>
                  <td data-label="Jumlah kedatangan" {...at(6, cn(TD, 'text-center text-gray-800', CARD.td))}>{item.qtyArrived}</td>
                  <td data-label="Jumlah rekap" {...at(7, cn(TD, 'text-center font-bold text-primary', CARD.td))}>{item.qtyPurchased ?? '-'}</td>
                </tr>
              ))}
              {!loading && !error && rows.length === 0 && (
                <tr className={CARD.full}>
                  <td colSpan={8} className={cn("px-4 py-10 text-center text-gray-400 italic", CARD.full)}>
                    Data tidak ditemukan untuk filter tersebut.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </ScrollableTable>

        <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />
      </div>

      {detailRow && (
        <DetailSheet
          open
          onOpenChange={(open) => { if (!open) setDetailId(null); }}
          title={detailRow.itemName}
          subtitle={detailRow.itemCode ?? 'Belum ada kode'}
          position={{ index: detailIndex, total: rows.length }}
          onPrev={detailIndex > 0 ? () => setDetailId(rows[detailIndex - 1].id) : undefined}
          onNext={detailIndex < rows.length - 1 ? () => setDetailId(rows[detailIndex + 1].id) : undefined}
        >
          <InfoPembatalan row={detailRow} />
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 text-sm">
            {([
              ['Tanggal', formatDate(detailRow.date)],
              ['Nomor PO', detailRow.referenceNo ?? '-'],
              ['No. SPK', detailRow.spk || '-'],
              ['Supplier', namaSupplier(detailRow)],
              ['Jumlah kedatangan', detailRow.qtyArrived],
              ['Jumlah rekap', detailRow.qtyPurchased ?? '-'],
              ['Lokasi', detailRow.locationCode ?? '-'],
              ['No. surat jalan', detailRow.supplierDeliveryNo ?? '-'],
              ['Catatan', detailRow.notes || '-'],
            ] as const).map(([k, v]) => (
              <div key={k} className="flex flex-col">
                <dt className="text-gray-500">{k}</dt>
                <dd className="font-semibold text-gray-900 break-words">{v}</dd>
              </div>
            ))}
          </dl>
        </DetailSheet>
      )}

      {isModalOpen && <FormBarangMasukModal onClose={() => setIsModalOpen(false)} onSave={handleSimpan} />}
    </div>
  );
}
