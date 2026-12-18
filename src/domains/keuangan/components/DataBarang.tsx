"use client";

import { ItemPhotoPanel } from '@/domains/inventory/components/ItemPhoto';
import { useState, type ComponentProps } from 'react';
import { downloadCsv } from '@/shared/lib/csv';
import { ExportExcellButton } from '@/shared/components/Tombol';
import Pagination from '@/shared/components/Pagination';
import BarangFilterPanel from '@/domains/inventory/components/BarangFilterPanel';
import { useDataBarang, useItemDetail } from '@/domains/inventory/components/data-barang/useDataBarang';
import DataBarangTable, { type BarangColumn, HargaCell, KategoriBadge, StokCell } from '@/domains/inventory/components/data-barang/DataBarangTable';
import DataBarangToolbar from '@/domains/inventory/components/data-barang/DataBarangToolbar';
import PageTitle from '@/shared/components/PageTitle';
import DetailSheet from '@/shared/components/DetailSheet';
import { useDetailParam } from "@/shared/hooks/useDetailParam";
import { PIN_HOVER } from '@/shared/components/table-styles';

export default function DataBarangKeuangan() {
  return <DataBarangReport />;
}

export function DataBarangReport({ showPrice = true, rowActions }: { showPrice?: boolean; rowActions?: ComponentProps<typeof DataBarangTable>['rowActions'] }) {
  const d = useDataBarang();
  const { dataBarang, total, selected, supplierName, locationCode } = d;
  const [printError, setPrintError] = useState("");

  // Barang yang detailnya terbuka di panel kanan (dari baris daftar, tanpa panggilan API baru).
  const { detailNo: detailId, show: setDetailId } = useDetailParam();
  const detailIndex = detailId === null ? -1 : dataBarang.findIndex((it) => it.id === detailId);
  const fetchedItem = useItemDetail(detailId, dataBarang);
  const detailItem = detailIndex >= 0 ? dataBarang[detailIndex] : fetchedItem;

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
    { label: 'Informasi Barang', sortKey: 'name', width: 260, tdClassName: 'px-6 py-3 font-medium text-gray-800 whitespace-normal break-words', cell: (item) => item.name },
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
    <div className="flex flex-col animate-in fade-in duration-500">
      <PageTitle title="Data barang" description="Kelola master data barang dan lokasi inventaris gudang."
        actions={<ExportExcellButton iconOnly onClick={handleExportExcel} disabled={d.loading || dataBarang.length === 0} />}
      />

      <div className="list-card">
        <DataBarangToolbar tableId="keuangan.data-barang"
          searchValue={d.searchQuery}
          onSearchChange={d.setSearchQuery}
          filters={<BarangFilterPanel value={d.filters} onChange={d.setFilters} categories={d.categories} units={d.units} suppliers={d.suppliers} locations={d.locations} />}
        />

        {(d.error || printError) && (
          <div className="mx-4 mt-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg">{d.error || printError}</div>
        )}

        <DataBarangTable tableId="keuangan.data-barang"
          rows={d.pageRows}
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
          pinLeft={2}
          bottomReserve={40}
          tbodyClassName="divide-y divide-gray-50"
        />

        <Pagination page={d.page} pageSize={d.pageSize} total={total} onPageChange={d.setPage} />
      </div>

      {detailItem && (
        <DetailSheet
          open
          onOpenChange={(open) => { if (!open) setDetailId(null); }}
          title={detailItem.name}
          subtitle={detailItem.code ?? 'Belum ada kode'}
          position={{ index: detailIndex, total: dataBarang.length }}
          onPrev={detailIndex > 0 ? () => setDetailId(dataBarang[detailIndex - 1].id) : undefined}
          onNext={detailIndex >= 0 && detailIndex < dataBarang.length - 1 ? () => setDetailId(dataBarang[detailIndex + 1].id) : undefined}
        >
          <ItemPhotoPanel item={detailItem} />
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
