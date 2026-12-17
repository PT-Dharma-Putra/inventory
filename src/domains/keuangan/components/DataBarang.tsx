"use client";

import { useState, type ComponentProps } from 'react';
import { downloadCsv } from '@/shared/lib/csv';
import { ExportExcellButton } from '@/shared/components/Tombol';
import TableFooter from '@/shared/components/TableFooter';
import SelectionBanner from '@/shared/components/SelectionBanner';
import BarangFilterPanel, { countActiveFilters } from '@/domains/inventory/components/BarangFilterPanel';
import { useDataBarang } from '@/domains/inventory/components/data-barang/useDataBarang';
import DataBarangTable, { type BarangColumn, HargaCell, KategoriBadge, StokCell } from '@/domains/inventory/components/data-barang/DataBarangTable';
import DataBarangToolbar, { FilterToggle } from '@/domains/inventory/components/data-barang/DataBarangToolbar';
import PageTitle from '@/shared/components/PageTitle';
import DetailSheet from '@/shared/components/DetailSheet';
import { useDetailParam } from "@/shared/hooks/useDetailParam";
import { PIN_HOVER } from '@/shared/components/table-styles';
import { fileUrl } from '@/shared/lib/api-client';

export default function DataBarangKeuangan() {
  return <DataBarangReport />;
}

export function DataBarangReport({ showPrice = true, rowActions }: { showPrice?: boolean; rowActions?: ComponentProps<typeof DataBarangTable>['rowActions'] }) {
  const d = useDataBarang();
  const { dataBarang, total, selected, clearSelection, supplierName, locationCode } = d;
  const [printError, setPrintError] = useState("");

  // Barang yang detailnya terbuka di panel kanan (dari baris daftar, tanpa panggilan API baru).
  const { detailNo: detailId, show: setDetailId } = useDetailParam();
  const detailIndex = detailId === null ? -1 : dataBarang.findIndex((it) => it.id === detailId);
  const detailItem = detailIndex >= 0 ? dataBarang[detailIndex] : null;

  // Semua barang sesuai pencarian/filter aktif sudah dimuat, jadi export mencakup seluruhnya.
  const handleExportExcel = () => {
    setPrintError("");
    try {
      const price = (value: unknown) => (showPrice ? [value] : []);
      const rows: unknown[][] = [['No', 'Kode Barang', 'Nama Barang', 'Supplier', 'Jumlah Stok', 'Satuan', 'Kategori', ...price('Harga'), 'Lokasi']];
      dataBarang.forEach((item, index) => rows.push([index + 1, item.code ?? '-', item.name, supplierName(item.supplierId), item.stock, item.unit, item.category, ...price(item.price), locationCode(item.locationId)]));
      downloadCsv(showPrice ? 'Data_Barang_Keuangan.csv' : 'Data_Barang.csv', rows);
    } catch (err) {
      setPrintError(err instanceof Error ? err.message : "Gagal export data barang.");
    }
  };

  const columns: BarangColumn[] = [
    { label: 'Informasi Barang', sortKey: 'name', width: 260, tdClassName: 'px-6 py-3 font-semibold text-gray-900 whitespace-normal break-words', cell: (item) => item.name },
    { label: 'Kode Barang', tdClassName: 'px-6 py-4 font-mono text-xs text-gray-500', cell: (item) => item.code ?? '-' },
    { label: 'Stok', sortKey: 'stock', cell: (item) => <StokCell stock={item.stock} /> },
    { label: 'Satuan', tdClassName: 'px-6 py-4 text-gray-600', cell: (item) => item.unit },
    { label: 'Kategori', sortKey: 'category', cell: (item) => <KategoriBadge category={item.category} /> },
    ...(showPrice ? [{ label: 'Harga Terbaru', sortKey: 'price', align: 'right', tdClassName: 'px-6 py-4 text-gray-700', cell: (item) => <HargaCell price={item.price} updatedAt={item.priceUpdatedAt} currency /> } satisfies BarangColumn] : []),
    { label: 'Lokasi', sortKey: 'locationCode', cell: (item) => (
      <span className="inline-flex items-center gap-1 text-gray-600 font-medium">
        <div className="w-1.5 h-1.5 rounded-full bg-primary"></div>
        {locationCode(item.locationId)}
      </span>
    ) },
  ];

  return (
    <div className="-m-4 md:-m-6 flex flex-col animate-in fade-in duration-500">
      <PageTitle title="Data barang" description="Kelola master data barang dan lokasi inventaris gudang." />

      <div className="flex flex-col">
        <DataBarangToolbar
          searchValue={d.searchQuery}
          onSearchChange={d.setSearchQuery}
          bulkActions={<ExportExcellButton iconOnly onClick={handleExportExcel} disabled={d.loading || dataBarang.length === 0} />}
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

        {(d.error || printError) && (
          <div className="mx-6 mt-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg">{d.error || printError}</div>
        )}

        <DataBarangTable
          rows={dataBarang}
          loading={d.loading}
          columns={columns}
          rowActions={rowActions}
          sort={d.sort}
          onSort={d.toggle}
          selection={{
            selected,
            allSelected: d.allSelected,
            onToggleRow: d.toggleRow,
            onToggleAll: d.toggleAll,
            disableAllWhenEmpty: true,
            revealOnHover: true,
          }}
          rowClassName={(item) => `${PIN_HOVER} transition-colors group cursor-pointer ${item.id === detailId ? 'bg-primary-tint [--pin-bg:var(--primary-tint)]' : ''}`}
          onRowClick={(item) => setDetailId(item.id)}
          pinLeft={3}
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
          position={{ index: detailIndex, total: dataBarang.length }}
          onPrev={detailIndex > 0 ? () => setDetailId(dataBarang[detailIndex - 1].id) : undefined}
          onNext={detailIndex < dataBarang.length - 1 ? () => setDetailId(dataBarang[detailIndex + 1].id) : undefined}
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
              ...(showPrice ? [['Harga terbaru', `Rp ${detailItem.price.toLocaleString('id-ID')}`] as const] : []),
              ['Supplier', supplierName(detailItem.supplierId)],
              ['Lokasi', locationCode(detailItem.locationId)],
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
