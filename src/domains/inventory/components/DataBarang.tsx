"use client";

import StockNotificationDetail from '@/domains/inventory/components/data-barang/StockNotificationDetail';

import StokMinimumCell from '@/domains/inventory/components/data-barang/StokMinimumCell';
import { useState } from 'react';
import { useCan } from '@/domains/auth/user-context';
import { Plus, QrCode } from 'lucide-react';
import { assignItemLocation, bulkAssignItemLocation } from '@/domains/inventory/api';
import type { ItemListRow } from '@/domains/inventory/types';
import { ApiError } from '@/shared/lib/api-client';
import { downloadCsv } from '@/shared/lib/csv';
import { ExportExcellButton } from '@/shared/components/Tombol';
import { fileUrl } from '@/shared/lib/api-client';
import TableFooter from '@/shared/components/TableFooter';
import SelectionBanner from '@/shared/components/SelectionBanner';
import PrintQrModal from './data-barang/PrintQrModal';
import BarangFilterPanel, { countActiveFilters } from './BarangFilterPanel';
import { useDataBarang } from './data-barang/useDataBarang';
import DataBarangTable, { type BarangColumn, StokCell } from './data-barang/DataBarangTable';
import DataBarangToolbar, { FilterToggle } from './data-barang/DataBarangToolbar';
import { LokasiBulkModal, LokasiModal } from './data-barang/modals/LokasiModal';
import { Button } from '@/components/ui/button';
import DetailSheet from '@/shared/components/DetailSheet';
import { useDetailParam } from "@/shared/hooks/useDetailParam";
import { PIN_HOVER } from '@/shared/components/table-styles';
import PageTitle from '@/shared/components/PageTitle';

export default function DataBarangGudang() {
  const canAssign = useCan('item.assign-location');
  const d = useDataBarang();
  const { dataBarang, total, selected, setSelected, clearSelection, supplierName, locationCode, reload } = d;

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeItem, setActiveItem] = useState<ItemListRow | null>(null);
  const [modalLocationId, setModalLocationId] = useState("");
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState("");
  const [printError, setPrintError] = useState("");
  const [qrItems, setQrItems] = useState<ItemListRow[] | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkLocationId, setBulkLocationId] = useState("");
  const [notice, setNotice] = useState("");
  // Barang yang detailnya terbuka di panel kanan (diambil dari baris daftar, tanpa panggilan API baru).
  const { detailNo: detailId, show: setDetailId } = useDetailParam();
  const detailIndex = detailId === null ? -1 : dataBarang.findIndex((it) => it.id === detailId);
  const detailItem = detailIndex >= 0 ? dataBarang[detailIndex] : null;

  const openAssignModal = (item: ItemListRow) => {
    setActiveItem(item);
    setModalLocationId("");
    setModalError("");
    setIsModalOpen(true);
  };

  const handleSimpanLokasi = async () => {
    if (!activeItem || !modalLocationId) {
      setModalError("Pilih lokasi.");
      return;
    }
    setSaving(true);
    setModalError("");
    try {
      await assignItemLocation(activeItem.id, { locationId: Number(modalLocationId) });
      reload();
      setIsModalOpen(false);
    } catch (err) {
      setModalError(err instanceof ApiError ? err.message : "Gagal menyimpan lokasi barang.");
    } finally {
      setSaving(false);
    }
  };

  // only items with a code have a label to print
  const selectedItems = [...selected.values()];
  const selectedPrintable = selectedItems.filter((it) => it.code);
  const selectedWithLocation = selectedItems.filter((it) => it.locationId !== null).length;

  const handleBulkAssign = async () => {
    if (!bulkLocationId) {
      setModalError("Pilih lokasi.");
      return;
    }
    setSaving(true);
    setModalError("");
    try {
      const res = await bulkAssignItemLocation({ itemIds: [...selected.keys()], locationId: Number(bulkLocationId) });
      const gagal = res.failed.map((f) => `${selected.get(f.id)?.name ?? `#${f.id}`}: ${f.reason}`).join("; ");
      setNotice(`${res.assigned} barang dipindahkan ke lokasi ${locationCode(Number(bulkLocationId))}${gagal ? `. Gagal: ${gagal}` : ""}`);
      setSelected(new Map());
      setBulkOpen(false);
      reload();
    } catch (err) {
      setModalError(err instanceof ApiError ? err.message : "Gagal menyimpan lokasi barang.");
    } finally {
      setSaving(false);
    }
  };

  // Semua barang sesuai pencarian/filter aktif sudah dimuat, jadi export mencakup seluruhnya.
  const handleExportExcel = () => {
    setPrintError("");
    try {
      const rows: unknown[][] = [['No', 'Kode Barang', 'Nama Barang', 'Supplier', 'Jumlah Stok', 'Satuan', 'Kategori', 'Lokasi']];
      dataBarang.forEach((item, index) => rows.push([index + 1, item.code ?? '-', item.name, supplierName(item.supplierId), item.stock, item.unit, item.category, locationCode(item.locationId)]));
      downloadCsv('Data_Barang_Gudang.csv', rows);
    } catch (err) {
      setPrintError(err instanceof Error ? err.message : "Gagal export data barang.");
    }
  };

  const columns: BarangColumn[] = [
    { label: 'Informasi Barang', sortKey: 'name', width: 260, tdClassName: 'font-medium text-gray-900 whitespace-normal break-words', cell: (item) => item.name },
    { label: 'Kode Barang', tdClassName: 'font-mono text-xs text-gray-500', cell: (item) => item.code ?? '-' },
    { label: 'Stok', sortKey: 'stock', align: 'right', cell: (item) => <StokCell stock={item.stock} /> },
    // Stok minimum hanya diatur PPIC dan Superadmin.
    { label: 'Stok Minimum', align: 'right', cell: (item) => <StokMinimumCell item={item} onSaved={reload} readOnly /> },
    { label: 'Satuan', tdClassName: 'text-gray-600', cell: (item) => item.unit },
    { label: 'Kategori', sortKey: 'category', tdClassName: 'text-gray-600', cell: (item) => item.category || '-' },
    { label: 'Lokasi', sortKey: 'locationCode', grow: true, cell: (item) => (
      <span className="inline-flex items-center gap-1 text-gray-600 font-medium">
        <div className="w-1.5 h-1.5 rounded-full bg-primary"></div>
        {locationCode(item.locationId)}
      </span>
    ) },
  ];

  return (
    <div className="-m-4 md:-m-6 flex flex-col animate-in fade-in duration-500">
      <StockNotificationDetail />
      <PageTitle title="Data barang" description="Kelola master data barang dan lokasi inventaris gudang."
        actions={<ExportExcellButton iconOnly onClick={handleExportExcel} disabled={d.loading || dataBarang.length === 0} />}
      />

      <div className="flex flex-col">
        <DataBarangToolbar
          searchValue={d.searchQuery}
          onSearchChange={d.setSearchQuery}
          bulkActions={<>
            <Button type="button" onClick={() => setQrItems(selectedPrintable)} disabled={selectedPrintable.length === 0} variant={selectedPrintable.length > 0 ? 'outline' : 'ghost'} size="lg">
              <QrCode className="w-4 h-4" />
              <span>Cetak Label QR{selectedPrintable.length> 0 ? ` (${selectedPrintable.length})` : ''}</span>
            </Button>
            {canAssign && (
              <Button type="button" onClick={() => { setBulkLocationId(""); setModalError(""); setBulkOpen(true); }} disabled={selected.size === 0} variant={selected.size > 0 ? 'outline' : 'ghost'} size="lg">
                <Plus className="w-4 h-4" />
                <span>Atur Lokasi{selected.size> 0 ? ` (${selected.size})` : ''}</span>
              </Button>
            )}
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

        {notice && (
          <div className="mx-6 mt-4 p-3 bg-green-50 text-green-700 text-sm rounded-lg flex items-start justify-between gap-3">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice("")} aria-label="Tutup notifikasi" className="font-bold leading-none text-green-700 hover:text-green-900">×</button>
          </div>
        )}

        {(d.error || printError) && (
          <div className="mx-6 mt-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg">{d.error || printError}</div>
        )}

        <DataBarangTable
          rows={dataBarang}
          loading={d.loading}
          columns={columns}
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
          footer={
            <div className="flex flex-wrap items-center justify-end gap-2">
              {detailItem.code && (
                <Button type="button" variant="outline" size="sm" className="inline-flex items-center gap-1.5" onClick={() => { setDetailId(null); setQrItems([detailItem]); }}>
                  <QrCode className="h-3.5 w-3.5" /> Cetak Label QR
                </Button>
              )}
              {canAssign && (
                <Button type="button" size="sm" onClick={() => { setDetailId(null); openAssignModal(detailItem); }}>
                  {detailItem.locationId === null ? 'Tambah Lokasi' : 'Edit Lokasi'}
                </Button>
              )}
            </div>
          }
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
              ['Lokasi', locationCode(detailItem.locationId)],
            ] as const).map(([k, v]) => (
              <div key={k} className="flex flex-col">
                <dt className="text-gray-500">{k}</dt>
                <dd className="font-semibold text-gray-900 break-words">{v}</dd>
              </div>
            ))}
            {detailItem.detail && (
              <div className="flex flex-col sm:col-span-2">
                <dt className="text-gray-500">Detail</dt>
                <dd className="font-semibold text-gray-900 whitespace-pre-wrap break-words">{detailItem.detail}</dd>
              </div>
            )}
          </dl>
        </DetailSheet>
      )}

      {bulkOpen && (
        <LokasiBulkModal
          count={selected.size}
          withLocation={selectedWithLocation}
          locations={d.locations}
          value={bulkLocationId}
          onChange={setBulkLocationId}
          onSave={handleBulkAssign}
          onClose={() => setBulkOpen(false)}
          saving={saving}
          error={modalError}
        />
      )}

      {isModalOpen && activeItem && (
        <LokasiModal
          itemName={activeItem.name}
          locations={d.locations}
          value={modalLocationId}
          onChange={setModalLocationId}
          onSave={handleSimpanLokasi}
          onClose={() => setIsModalOpen(false)}
          saving={saving}
          error={modalError}
        />
      )}
      {qrItems && qrItems.length > 0 && (
        <PrintQrModal items={qrItems} onClose={() => setQrItems(null)} />
      )}
    </div>
  );
}
