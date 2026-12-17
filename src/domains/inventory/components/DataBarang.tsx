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
import RowActions from '@/shared/components/RowActions';
import ActionIcon from '@/shared/components/ActionIcon';
import TableFooter from '@/shared/components/TableFooter';
import SelectionBanner from '@/shared/components/SelectionBanner';
import PrintQrModal from './data-barang/PrintQrModal';
import BarangFilterPanel, { countActiveFilters } from './BarangFilterPanel';
import { useDataBarang } from './data-barang/useDataBarang';
import DataBarangTable, { type BarangColumn, KategoriBadge, StokCell } from './data-barang/DataBarangTable';
import DataBarangToolbar, { FilterToggle } from './data-barang/DataBarangToolbar';
import { LokasiBulkModal, LokasiModal } from './data-barang/modals/LokasiModal';
import { Button } from '@/components/ui/button';
import DetailSheet from '@/shared/components/DetailSheet';
import { PIN_HOVER } from '@/shared/components/table-styles';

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
  const [detailId, setDetailId] = useState<number | null>(null);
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
    { label: 'Informasi Barang', sortKey: 'name', width: 240, tdClassName: 'px-6 py-4 font-bold text-gray-900 whitespace-normal break-words', cell: (item) => item.name },
    { label: 'Kode Barang', tdClassName: 'px-6 py-4 font-mono text-xs text-gray-500', cell: (item) => item.code ?? '-' },
    { label: 'Stok', sortKey: 'stock', cell: (item) => <StokCell stock={item.stock} /> },
    // Stok minimum hanya diatur PPIC dan Superadmin.
    { label: 'Stok Minimum', cell: (item) => <StokMinimumCell item={item} onSaved={reload} readOnly /> },
    { label: 'Satuan', tdClassName: 'px-6 py-4 text-gray-600', cell: (item) => item.unit },
    { label: 'Kategori', sortKey: 'category', cell: (item) => <KategoriBadge category={item.category} /> },
    { label: 'Lokasi', sortKey: 'locationCode', cell: (item) => (
      <span className="inline-flex items-center gap-1 text-gray-600 font-medium">
        <div className="w-1.5 h-1.5 rounded-full bg-primary"></div>
        {locationCode(item.locationId)}
      </span>
    ) },
  ];

  const renderRowActions = (item: ItemListRow) => (
    <div className="flex items-center justify-center">
      <RowActions label={`Aksi barang ${item.name}`} items={[
        { key: 'location', label: item.locationId === null ? 'Tambah Lokasi' : 'Edit Lokasi', icon: <ActionIcon action={item.locationId === null ? 'add' : 'edit'} />, onClick: () => openAssignModal(item), hidden: !canAssign },
        { key: 'qr', label: 'Cetak Label QR', icon: <ActionIcon action="qr" />, onClick: () => setQrItems([item]), hidden: !item.code },
      ]} />
    </div>
  );

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
      <StockNotificationDetail />
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-gray-900 mb-1">Data barang</h1>
          <p className="text-gray-500 text-sm">Kelola master data barang dan lokasi inventaris gudang.</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col">
        <DataBarangToolbar
          searchValue={d.searchQuery}
          onSearchChange={d.setSearchQuery}
          bulkActions={<>
            <Button type="button" onClick={() => setQrItems(selectedPrintable)} disabled={selectedPrintable.length === 0} variant="outline" className="flex items-center gap-2">
              <QrCode className="w-4 h-4" />
              <span>Cetak Label QR{selectedPrintable.length> 0 ? ` (${selectedPrintable.length})` : ''}</span>
            </Button>
            {canAssign && (
              <Button type="button" onClick={() => { setBulkLocationId(""); setModalError(""); setBulkOpen(true); }} disabled={selected.size === 0} variant="outline" className="flex items-center gap-2">
                <Plus className="w-4 h-4" />
                <span>Atur Lokasi{selected.size> 0 ? ` (${selected.size})` : ''}</span>
              </Button>
            )}
            <ExportExcellButton onClick={handleExportExcel} disabled={d.loading || dataBarang.length === 0} />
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
          <div className="mx-5 mt-5 p-3 bg-green-50 text-green-700 text-sm rounded-lg flex items-start justify-between gap-3">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice("")} aria-label="Tutup notifikasi" className="font-bold leading-none text-green-700 hover:text-green-900">×</button>
          </div>
        )}

        {(d.error || printError) && (
          <div className="mx-5 mt-5 p-3 bg-red-50 text-red-600 text-sm rounded-lg">{d.error || printError}</div>
        )}

        <DataBarangTable
          rows={dataBarang}
          loading={d.loading}
          columns={columns}
          sort={d.sort}
          onSort={d.toggle}
          photo={{ canUpload: false }}
          selection={{
            selected,
            allSelected: d.allSelected,
            onToggleRow: d.toggleRow,
            onToggleAll: d.toggleAll,
            disableAllWhenEmpty: true,
            revealOnHover: true,
          }}
          rowActions={renderRowActions}
          rowClassName={(item) => `${PIN_HOVER} transition-colors group cursor-pointer ${item.id === detailId ? 'bg-primary-tint [--pin-bg:var(--primary-tint)]' : ''}`}
          onRowClick={(item) => setDetailId(item.id)}
          pinLeft={4}
          pinRight
          tbodyClassName="divide-y divide-gray-50"
        />

        <TableFooter total={total} unit="barang" />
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
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 text-sm">
            {([
              ['Nama barang', detailItem.name],
              ['Kode barang', detailItem.code ?? '-'],
              ['Kategori', detailItem.category || '-'],
              ['Satuan', detailItem.unit],
              ['Stok', detailItem.stock],
              ['Stok minimum', detailItem.minimumStock ?? '-'],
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
