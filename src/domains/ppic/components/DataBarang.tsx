"use client";

import { Button } from '@/components/ui/button';
import { confirmAction } from '@/shared/components/ConfirmHost';
import StockNotificationDetail from '@/domains/inventory/components/data-barang/StockNotificationDetail';

import StokMinimumCell from '@/domains/inventory/components/data-barang/StokMinimumCell';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { useCan } from '@/domains/auth/user-context';
import { Plus, Filter, Images, ListChecks } from 'lucide-react';
import { createItem, deleteItem, updateItem } from '@/domains/inventory/api';
import type { ItemListRow } from '@/domains/inventory/types';
import { downloadCsv } from '@/shared/lib/csv';
import { ApiError } from '@/shared/lib/api-client';
import TableFooter from '@/shared/components/TableFooter';
import RowActions from '@/shared/components/RowActions';
import ActionIcon from '@/shared/components/ActionIcon';
import { ExportExcellButton } from '@/shared/components/Tombol';
import { kodeKategoriNotice } from '@/domains/inventory/item-code-notice';
import { useDataBarang } from '@/domains/inventory/components/data-barang/useDataBarang';
import DataBarangTable, { type BarangColumn, HargaCell, KategoriBadge, StokCell } from '@/domains/inventory/components/data-barang/DataBarangTable';
import DataBarangToolbar from '@/domains/inventory/components/data-barang/DataBarangToolbar';
import ItemFormModal, { type ItemForm } from '@/domains/inventory/components/data-barang/modals/ItemFormModal';
import BulkStokMinimumModal from '@/domains/inventory/components/data-barang/BulkStokMinimumModal';
import SelectionBanner from '@/shared/components/SelectionBanner';
const BulkPhotoModal = dynamic(() => import('@/domains/inventory/components/BulkPhotoModal'), { ssr: false });

const emptyForm: ItemForm = { name: '', unit: '', category: '' };

export default function DataBarangPPIC() {
  const canCreate = useCan("item.create");
  const canUpdate = useCan("item.update");
  const canDelete = useCan("item.delete");
  const canUploadPhoto = useCan("item.upload-photo");
  const d = useDataBarang({ cacheReferenceLists: true });
  const { dataBarang, total, selected, setSelected, clearSelection, reload, supplierName, locationCode } = d;

  const [actionError, setActionError] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState<ItemForm>(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState("");
  const [notice, setNotice] = useState("");

  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkUploaded, setBulkUploaded] = useState(false); // centangan dikosongkan hanya bila sudah ada upload
  const [bulkStokOpen, setBulkStokOpen] = useState(false);
  const [bulkStokApplied, setBulkStokApplied] = useState(false);
  // Checkbox dipakai untuk foto massal dan plotting stok minimum massal.
  const showSelection = canUploadPhoto || canUpdate;
  const error = actionError || d.error;

  const handleSimpan = async () => {
    if (!formData.name || !formData.unit || !formData.category) {
      setModalError('Mohon lengkapi semua data!');
      return;
    }
    setSaving(true);
    setModalError("");
    setNotice("");
    try {
      if (editingId) {
        const before = dataBarang.find((i) => i.id === editingId);
        const updated = await updateItem(editingId, {
          name: formData.name,
          unit: formData.unit,
          category: formData.category,
        });
        if (before && before.category !== formData.category) {
          setNotice(kodeKategoriNotice([{ from: before.code, to: updated.code }]));
        }
      } else {
        await createItem({
          name: formData.name,
          unit: formData.unit,
          category: formData.category,
        });
      }
      reload();
      setIsModalOpen(false);
      setEditingId(null);
      setFormData(emptyForm);
    } catch (err) {
      setModalError(err instanceof ApiError ? err.message : "Gagal menyimpan barang.");
    } finally {
      setSaving(false);
    }
  };

  const handleMulaiTambah = () => {
    setEditingId(null);
    setFormData(emptyForm);
    setModalError("");
    setIsModalOpen(true);
  };

  const handleEdit = (item: ItemListRow) => {
    setEditingId(item.id);
    setFormData({
      name: item.name,
      unit: item.unit,
      category: item.category,
    });
    setModalError("");
    setIsModalOpen(true);
  };

  const handleHapus = async (id: number) => {
    if (!(await confirmAction({ title: 'Apakah Anda yakin ingin menghapus data ini?', confirmLabel: 'Hapus', destructive: true }))) return;
    try {
      await deleteItem(id);
      reload();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Gagal menghapus barang.");
    }
  };

  const handleExportCSV = () => {
    const rows: unknown[][] = [['No', 'Kode Barang', 'Nama Barang', 'Supplier', 'Jumlah Stok', 'Satuan', 'Kategori', 'Harga', 'Lokasi']];
    dataBarang.forEach((item, index) => rows.push([index + 1, item.code ?? '-', item.name, supplierName(item.supplierId), item.stock, item.unit, item.category, item.price, locationCode(item.locationId)]));
    downloadCsv('Data_Barang_PPIC.csv', rows);
  };

  const columns: BarangColumn[] = [
    { label: 'Kode Barang', tdClassName: 'px-6 py-4 font-mono text-xs text-gray-500', cell: (item) => item.code ?? '-' },
    { label: 'Informasi Barang', sortKey: 'name', tdClassName: 'px-6 py-4 font-bold text-gray-900', cell: (item) => item.name },
    { label: 'Stok', sortKey: 'stock', cell: (item) => <StokCell stock={item.stock} /> },
    { label: 'Stok Minimum', cell: (item) => <StokMinimumCell item={item} onSaved={reload} /> },
    { label: 'Satuan', tdClassName: 'px-6 py-4 text-gray-600', cell: (item) => item.unit },
    { label: 'Kategori', sortKey: 'category', cell: (item) => <KategoriBadge category={item.category} /> },
    { label: 'Harga Terbaru', sortKey: 'price', align: 'right', tdClassName: 'px-6 py-4 text-gray-700', cell: (item) => <HargaCell price={item.price} updatedAt={item.priceUpdatedAt} currency /> },
    { label: 'Lokasi', sortKey: 'locationCode', cell: (item) => (
      <span className="inline-flex items-center gap-1 text-gray-600 font-medium">
        <div className="w-1.5 h-1.5 rounded-full bg-blue-500"></div>
        {locationCode(item.locationId)}
      </span>
    ) },
  ];

  const renderRowActions = (item: ItemListRow) => (
    <div className="flex items-center justify-center">
      <RowActions label={`Aksi barang ${item.name}`} items={[
        { key: 'edit', label: 'Edit Data', icon: <ActionIcon action="edit" />, onClick: () => handleEdit(item), hidden: !canUpdate },
        { key: 'delete', label: 'Hapus Data', icon: <ActionIcon action="delete" />, onClick: () => handleHapus(item.id), danger: true, hidden: !canDelete },
      ]} />
    </div>
  );

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
      <StockNotificationDetail />
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-gray-900 mb-1 uppercase">DATA BARANG</h1>
          <p className="text-gray-500 text-sm">Kelola master data barang, material, dan stok inventaris PPIC.</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col">
        <DataBarangToolbar
          searchValue={d.searchQuery}
          onSearchChange={d.setSearchQuery}
          searchInputClassName="block w-full pl-10 pr-3 py-2 border border-gray-200 rounded-xl leading-5 bg-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary sm:text-sm transition-all"
          bulkActions={<>
            {canUpdate && (
              <Button
                type="button"
                onClick={() => setBulkStokOpen(true)}
                disabled={selected.size === 0}
                variant="outline"
              className="gap-2 border-primary text-primary bg-primary-tint hover:bg-primary-tint"
            >
                <ListChecks className="w-4 h-4" />
                {`Atur Stok Minimum (${selected.size})`}
              </Button>
            )}
            {canUploadPhoto && (
              <Button
                type="button"
                onClick={() => setBulkOpen(true)}
                disabled={selected.size === 0}
                variant="outline"
              className="gap-2 border-primary text-primary bg-primary-tint hover:bg-primary-tint"
            >
                <Images className="w-4 h-4" />
                {`Pasang Foto Massal (${selected.size})`}
              </Button>
            )}
            <ExportExcellButton onClick={handleExportCSV} disabled={d.loading || dataBarang.length === 0} />
          </>}
          filter={
            <Button variant="outline" className="gap-2 text-gray-600">
              <Filter className="w-4 h-4" />
              <span>Filter</span>
            </Button>
          }
          trailing={canCreate && (
            <Button
              onClick={handleMulaiTambah}
              className="gap-2 px-5"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Tambah Data</span>
            </Button>
          )}
        />

        <SelectionBanner count={selected.size} onClear={clearSelection} />

        {notice && <div className="mx-5 mt-5 p-3 bg-green-50 text-green-700 text-sm rounded-lg">{notice}</div>}

        {error && (
          <div className="mx-5 mt-5 p-3 bg-red-50 text-red-600 text-sm rounded-lg">{error}</div>
        )}

        <DataBarangTable
          rows={dataBarang}
          loading={d.loading}
          columns={columns}
          sort={d.sort}
          onSort={d.toggle}
          photo={{ canUpload: canUploadPhoto, onUploaded: reload }}
          selection={showSelection ? {
            selected,
            allSelected: d.allSelected,
            onToggleRow: d.toggleRow,
            onToggleAll: d.toggleAll,
            checkboxClassName: 'w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary',
          } : undefined}
          rowActions={renderRowActions}
          rowClassName={() => 'hover:bg-purple-50/30 transition-colors group'}
          tbodyClassName="divide-y divide-gray-50"
        />
        <TableFooter total={total} unit="barang" />
      </div>

      {bulkStokOpen && (
        <BulkStokMinimumModal
          items={[...selected.values()]}
          onClose={() => { setBulkStokOpen(false); if (bulkStokApplied) setSelected(new Map()); setBulkStokApplied(false); }}
          onApplied={() => { setBulkStokApplied(true); reload(); }}
        />
      )}

      {bulkOpen && (
        <BulkPhotoModal
          items={[...selected.values()]}
          onClose={() => { setBulkOpen(false); if (bulkUploaded) setSelected(new Map()); setBulkUploaded(false); }}
          onDone={() => { setBulkUploaded(true); reload(); }}
        />
      )}

      {isModalOpen && (
        <ItemFormModal
          form={formData}
          setForm={setFormData}
          units={d.units}
          categories={d.categories}
          error={modalError}
          saving={saving}
          onSave={handleSimpan}
          onCancel={() => { setIsModalOpen(false); setEditingId(null); }}
        />
      )}
    </div>
  );
}
