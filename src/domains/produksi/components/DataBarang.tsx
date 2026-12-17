"use client";

import { useCan } from "@/domains/auth/user-context";
import BarangFilterPanel, { countActiveFilters } from "@/domains/inventory/components/BarangFilterPanel";
import DataBarangTable, { type BarangColumn, KategoriBadge, StokCell } from "@/domains/inventory/components/data-barang/DataBarangTable";
import { FilterToggle } from "@/domains/inventory/components/data-barang/DataBarangToolbar";
import { useDataBarang } from "@/domains/inventory/components/data-barang/useDataBarang";
import { downloadCsv } from "@/shared/lib/csv";
import { detailNav, useDetailParam } from "@/shared/hooks/useDetailParam";
import { ExportExcellButton } from "@/shared/components/Tombol";
import ListToolbar from '@/shared/components/ListToolbar';
import PageTitle from "@/shared/components/PageTitle";
import TableFooter from "@/shared/components/TableFooter";
import { PIN_HOVER } from "@/shared/components/table-styles";
import DetailBarangSheet from "./DetailBarangSheet";

// Data barang untuk Produksi: hanya lihat, tanpa harga. Klik baris membuka panel detail beserta kartu stok.
export default function DataBarang() {
  const canView = useCan("item.view");
  if (!canView) return <p role="alert">Anda tidak memiliki izin untuk melihat Data Barang.</p>;
  return <DataBarangList />;
}

function DataBarangList() {
  const d = useDataBarang();
  const { dataBarang, total, locationCode, supplierName } = d;
  const detail = useDetailParam();
  const nav = detailNav(dataBarang, (item) => item.id, detail.detailId);

  const handleExport = () => {
    const rows: unknown[][] = [["No", "Kode Barang", "Nama Barang", "Supplier", "Jumlah Stok", "Satuan", "Kategori", "Lokasi"]];
    dataBarang.forEach((item, index) => rows.push([index + 1, item.code ?? "-", item.name, supplierName(item.supplierId), item.stock, item.unit, item.category, locationCode(item.locationId)]));
    downloadCsv("Data_Barang.csv", rows);
  };

  const columns: BarangColumn[] = [
    { label: "Informasi Barang", sortKey: "name", width: 260, tdClassName: "px-6 py-3 font-semibold text-gray-900 whitespace-normal break-words", cell: (item) => item.name },
    { label: "Kode Barang", tdClassName: "px-6 py-4 font-mono text-xs text-gray-500", cell: (item) => item.code ?? "-" },
    { label: "Stok", sortKey: "stock", cell: (item) => <StokCell stock={item.stock} /> },
    { label: "Satuan", tdClassName: "px-6 py-4 text-gray-600", cell: (item) => item.unit },
    { label: "Kategori", sortKey: "category", cell: (item) => <KategoriBadge category={item.category} /> },
    { label: "Lokasi", sortKey: "locationCode", cell: (item) => (
      <span className="inline-flex items-center gap-1 text-gray-600 font-medium">
        <div className="w-1.5 h-1.5 rounded-full bg-primary"></div>
        {locationCode(item.locationId)}
      </span>
    ) },
  ];

  return (
    <div className="-m-4 md:-m-6 flex flex-col animate-in fade-in duration-500">
      <PageTitle title="Data barang" description="Lihat data barang, stok, dan lokasi inventaris." />

      <ListToolbar
        searchValue={d.searchQuery}
        onSearchChange={d.setSearchQuery}
        placeholder="Cari kode atau nama barang..."
        actions={<>
          <ExportExcellButton iconOnly onClick={handleExport} disabled={d.loading || dataBarang.length === 0} />
          <FilterToggle open={d.showFilter} count={countActiveFilters(d.filters)} onToggle={() => d.setShowFilter((v) => !v)} />
        </>}
      />

      {d.showFilter && (
        <BarangFilterPanel value={d.filters} onChange={d.setFilters} categories={d.categories} units={d.units} suppliers={d.suppliers} locations={d.locations} />
      )}

      {d.error && <div className="mx-6 mt-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg">{d.error}</div>}

      <DataBarangTable
        rows={dataBarang}
        loading={d.loading}
        columns={columns}
        sort={d.sort}
        onSort={d.toggle}
        rowClassName={(item) => `${PIN_HOVER} transition-colors group cursor-pointer ${String(item.id) === detail.detailId ? "bg-primary-tint [--pin-bg:var(--primary-tint)]" : ""}`}
        onRowClick={(item) => detail.openDetail(item.id)}
        pinLeft={2}
        bottomReserve={40}
        tbodyClassName="divide-y divide-gray-50"
      />
      <TableFooter total={total} unit="barang" className="px-6 py-2" />

      {nav.row && (
        <DetailBarangSheet
          item={nav.row}
          position={{ index: nav.index, total: dataBarang.length }}
          onPrev={nav.prev ? () => detail.setDetail(nav.prev!.id) : undefined}
          onNext={nav.next ? () => detail.setDetail(nav.next!.id) : undefined}
          onClose={detail.closeDetail}
        />
      )}
    </div>
  );
}
