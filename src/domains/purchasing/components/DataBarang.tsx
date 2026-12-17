"use client";

import StockNotificationDetail from '@/domains/inventory/components/data-barang/StockNotificationDetail';

import StokMinimumCell from '@/domains/inventory/components/data-barang/StokMinimumCell';
import { useState } from 'react';
import Link from 'next/link';
import { downloadCsv } from '@/shared/lib/csv';
import { useCan } from '@/domains/auth/user-context';
import { ExportExcellButton } from '@/shared/components/Tombol';
import TableFooter from '@/shared/components/TableFooter';
import SelectionBanner from '@/shared/components/SelectionBanner';
import BarangFilterPanel, { countActiveFilters } from '@/domains/inventory/components/BarangFilterPanel';
import { useDataBarang } from '@/domains/inventory/components/data-barang/useDataBarang';
import DataBarangTable, { type BarangColumn, KategoriBadge, StokCell } from '@/domains/inventory/components/data-barang/DataBarangTable';
import DataBarangToolbar, { FilterToggle } from '@/domains/inventory/components/data-barang/DataBarangToolbar';
import BulkSupplierAction, { type SupplierMappingResult } from '@/domains/inventory/components/data-barang/BulkSupplierAction';
import { formatSupplierAmount, materialSuppliers, sortBySupplierAverage, supplierPriceSummary } from '../material-suppliers';
import { buttonVariants } from '@/components/ui/button';
import DetailSheet from '@/shared/components/DetailSheet';
import { useDetailParam } from "@/shared/hooks/useDetailParam";
import { PIN_HOVER } from '@/shared/components/table-styles';
import { fileUrl } from '@/shared/lib/api-client';
import PageTitle from '@/shared/components/PageTitle';

export default function DataBarangPurchasing() {
  const canView = useCan('item.view');
  // PUT /items/:id/suppliers membutuhkan item.update + item.set-supplier.
  const canUpdateItem = useCan('item.update');
  const canSetSupplier = useCan('item.set-supplier');
  const canAssignSupplier = canUpdateItem && canSetSupplier;
  const d = useDataBarang({ clientSortKeys: ['averagePrice'] });
  const { dataBarang, total, supplierName, locationCode, reload, selected, setSelected, clearSelection, toggleRow, toggleAll, allSelected } = d;
  const displayedItems = sortBySupplierAverage(dataBarang, d.sort);

  const [exportError, setExportError] = useState('');
  const [supplierNotice, setSupplierNotice] = useState<{ text: string; failed: boolean } | null>(null);
  const error = d.error || exportError;
  // Barang yang detailnya terbuka di panel kanan (dari baris daftar, tanpa panggilan API baru).
  const { detailNo: detailId, show: setDetailId } = useDetailParam();
  const detailIndex = detailId === null ? -1 : displayedItems.findIndex((it) => it.id === detailId);
  const detailItem = detailIndex >= 0 ? displayedItems[detailIndex] : null;

  const handleSupplierFinished = (result: SupplierMappingResult) => {
    const failedIds = new Set(result.failed.map((f) => f.id));
    // Barang yang gagal tetap tercentang supaya bisa dicoba ulang.
    setSelected(new Map([...selected.entries()].filter(([id]) => failedIds.has(id))));
    const failedText = result.failed.map((f) => `${f.name}: ${f.reason}`).join('; ');
    setSupplierNotice({
      text: `${result.assigned} barang dipetakan ke ${result.supplierName}.${failedText ? ` Gagal: ${failedText}` : ''}`,
      failed: result.failed.length > 0,
    });
    reload();
  };

  // Semua barang sesuai pencarian/filter aktif sudah dimuat, jadi export mencakup seluruhnya.
  const handleExportCSV = () => {
    setExportError('');
    try {
      const rows: unknown[][] = [['No', 'Kode Barang', 'Nama Barang', 'Supplier', 'Jumlah Stok', 'Satuan', 'Kategori', 'Harga Rata-rata', 'Lokasi']];
      displayedItems.forEach((item, index) => rows.push([index + 1, item.code ?? '-', item.name, supplierName(item.supplierId), item.stock, item.unit, item.category, supplierPriceSummary(materialSuppliers(item)).average ?? '-', locationCode(item.locationId)]));
      downloadCsv('Data_Barang_Purchasing.csv', rows);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Gagal export data barang.');
    }
  };

  const columns: BarangColumn[] = [
    { label: 'Informasi Barang', sortKey: 'name', width: 260, tdClassName: 'px-6 py-3 font-semibold text-gray-900 whitespace-normal break-words', cell: (item) => item.name },
    { label: 'Kode Barang', tdClassName: 'px-6 py-4 font-mono text-xs text-gray-500', cell: (item) => item.code ?? '-' },
    { label: 'Stok', sortKey: 'stock', cell: (item) => <StokCell stock={item.stock} /> },
    // Stok minimum diatur PPIC; Purchasing hanya melihat nilainya.
    { label: 'Stok Minimum', cell: (item) => <StokMinimumCell item={item} onSaved={reload} readOnly /> },
    { label: 'Satuan', tdClassName: 'px-6 py-4 text-gray-600', cell: (item) => item.unit },
    { label: 'Kategori', sortKey: 'category', cell: (item) => <KategoriBadge category={item.category} /> },
    { label: 'Harga Rata-rata', sortKey: 'averagePrice', align: 'right', tdClassName: 'px-6 py-4 text-gray-700 text-right', cell: (item) => formatSupplierAmount(supplierPriceSummary(materialSuppliers(item)).average) },
    { label: 'Lokasi', sortKey: 'locationCode', cell: (item) => (
      <span className="inline-flex items-center gap-1 text-gray-600 font-medium">
        <div className="w-1.5 h-1.5 rounded-full bg-primary"></div>
        {locationCode(item.locationId)}
      </span>
    ) },
  ];

  return (
    <div className="-m-4 md:-m-6 flex flex-col animate-in fade-in duration-500">
      <StockNotificationDetail />
      <PageTitle title="Data barang" description="Kelola master data barang, material, dan stok inventaris Purchasing."
        actions={<ExportExcellButton iconOnly onClick={handleExportCSV} disabled={d.loading || dataBarang.length === 0} />}
      />

      <div className="flex flex-col">
        <DataBarangToolbar
          searchValue={d.searchQuery}
          onSearchChange={d.setSearchQuery}
          bulkActions={<>
            <BulkSupplierAction
              selected={selected}
              suppliers={d.suppliers}
              canAssignSupplier={canAssignSupplier}
              onFinished={handleSupplierFinished}
            />
          </>}
          filter={<FilterToggle open={d.showFilter} count={countActiveFilters(d.filters)} onToggle={() => d.setShowFilter((v) => !v)} />}
        />

        {d.showFilter && (
          <BarangFilterPanel
            value={d.filters}
            onChange={d.setFilters}
            categories={d.categories}
            units={d.units}
            suppliers={d.suppliers}
            locations={d.locations}
          />
        )}

        <SelectionBanner count={selected.size} onClear={clearSelection} />

        {error && (
          <div className="mx-6 mt-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg">{error}</div>
        )}

        {supplierNotice && (
          <div
            role="status"
            className={`mx-6 mt-4 p-3 text-sm rounded-lg ${supplierNotice.failed ? 'bg-amber-50 text-amber-700' : 'bg-green-50 text-green-700'}`}
          >
            {supplierNotice.text}
          </div>
        )}

        <DataBarangTable
          rows={displayedItems}
          loading={d.loading}
          columns={columns}
          sort={d.sort}
          onSort={d.toggle}
          selection={canAssignSupplier ? {
            selected,
            allSelected,
            onToggleRow: toggleRow,
            onToggleAll: toggleAll,
            disableAllWhenEmpty: true,
            revealOnHover: true,
          } : undefined}
          rowClassName={(item) => `${PIN_HOVER} transition-colors group cursor-pointer ${item.id === detailId ? 'bg-primary-tint [--pin-bg:var(--primary-tint)]' : ''}`}
          onRowClick={(item) => setDetailId(item.id)}
          pinLeft={canAssignSupplier ? 3 : 2}
          bottomReserve={40}
          tbodyClassName="divide-y divide-gray-50"
        />
        <TableFooter total={total} unit="barang" className="px-6 py-2" />
      </div>

      {detailItem && (
        <DetailSheet
          open
          onOpenChange={(open) => { if (!open) setDetailId(null); }}
          title={detailItem.name}
          subtitle={detailItem.code ?? 'Belum ada kode'}
          position={{ index: detailIndex, total: displayedItems.length }}
          onPrev={detailIndex > 0 ? () => setDetailId(displayedItems[detailIndex - 1].id) : undefined}
          onNext={detailIndex < displayedItems.length - 1 ? () => setDetailId(displayedItems[detailIndex + 1].id) : undefined}
          footer={canView && (
            <div className="flex justify-end">
              <Link href={`/dashboard/purchasing/master/data-barang/${detailItem.id}`} aria-label={`Detail supplier ${detailItem.name}`} className={buttonVariants({ size: 'sm' })}>
                Detail supplier
              </Link>
            </div>
          )}
        >
          {detailItem.photo && (
            // eslint-disable-next-line @next/next/no-img-element -- foto dilayani oleh host API, bukan aset Next
            <img src={fileUrl(detailItem.photo.display)} alt={`Foto ${detailItem.name}`} className="mb-4 max-h-64 w-full rounded-lg border border-gray-200 bg-gray-50 object-contain" />
          )}
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 text-sm">
            {([
              ['Nama barang', detailItem.name],
              ['Kode barang', detailItem.code ?? '-'],
              ['Kategori', detailItem.category || '-'],
              ['Satuan', detailItem.unit],
              ['Stok', detailItem.stock],
              ['Stok minimum', detailItem.minimumStock ?? '–'],
              ['Harga rata-rata', formatSupplierAmount(supplierPriceSummary(materialSuppliers(detailItem)).average)],
              ['Lokasi', locationCode(detailItem.locationId)],
              ['Supplier', materialSuppliers(detailItem).map((sp) => sp.name).join(', ') || '-'],
            ] as const).map(([k, v]) => (
              <div key={k} className="flex flex-col">
                <dt className="text-gray-500">{k}</dt>
                <dd className="font-semibold text-gray-900 break-words">{v}</dd>
              </div>
            ))}
          </dl>
        </DetailSheet>
      )}
    </div>
  );
}
