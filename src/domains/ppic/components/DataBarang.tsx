"use client";

import { Button } from '@/components/ui/button';
import { confirmAction } from '@/shared/components/ConfirmHost';
import StockNotificationDetail from '@/domains/inventory/components/data-barang/StockNotificationDetail';

import StokMinimumCell from '@/domains/inventory/components/data-barang/StokMinimumCell';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { useCan } from '@/domains/auth/user-context';
import { Plus, Images, ListChecks } from 'lucide-react';
import { createItem, deleteItem, updateItem } from '@/domains/inventory/api';
import type { ItemListRow } from '@/domains/inventory/types';
import { downloadCsv } from '@/shared/lib/csv';
import { ApiError } from '@/shared/lib/api-client';
import TableFooter from '@/shared/components/TableFooter';
import ItemPhoto from '@/domains/inventory/components/ItemPhoto';
import DetailSheet from '@/shared/components/DetailSheet';
import { useDetailParam } from "@/shared/hooks/useDetailParam";
import { PIN_HOVER } from '@/shared/components/table-styles';
import BarangFilterPanel, { countActiveFilters } from '@/domains/inventory/components/BarangFilterPanel';
import { ExportExcellButton } from '@/shared/components/Tombol';
import { kodeKategoriNotice } from '@/domains/inventory/item-code-notice';
import { useDataBarang } from '@/domains/inventory/components/data-barang/useDataBarang';
import DataBarangTable, { type BarangColumn, HargaCell, KategoriBadge, StokCell } from '@/domains/inventory/components/data-barang/DataBarangTable';
import DataBarangToolbar, { FilterToggle } from '@/domains/inventory/components/data-barang/DataBarangToolbar';
import ItemFormModal, { type ItemForm } from '@/domains/inventory/components/data-barang/modals/ItemFormModal';
import BulkStokMinimumModal from '@/domains/inventory/components/data-barang/BulkStokMinimumModal';
import SelectionBanner from '@/shared/components/SelectionBanner';
import PageTitle from '@/shared/components/PageTitle';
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
  // Barang yang detailnya terbuka di panel kanan (diambil dari baris daftar, tanpa panggilan API baru).
  const { detailNo: detailId, show: setDetailId } = useDetailParam();
  const detailIndex = detailId === null ? -1 : dataBarang.findIndex((it) => it.id === detailId);
  const detailItem = detailIndex >= 0 ? dataBarang[detailIndex] : null;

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
    { label: 'Informasi Barang', sortKey: 'name', width: 260, tdClassName: 'px-6 py-3 font-semibold text-gray-900 whitespace-normal break-words', cell: (item) => item.name },
    { label: 'Kode Barang', tdClassName: 'px-6 py-4 font-mono text-xs text-gray-500', cell: (item) => item.code ?? '-' },
    { label: 'Stok', sortKey: 'stock', cell: (item) => <StokCell stock={item.stock} /> },
    { label: 'Stok Minimum', cell: (item) => <StokMinimumCell item={item} onSaved={reload} /> },
    { label: 'Satuan', tdClassName: 'px-6 py-4 text-gray-600', cell: (item) => item.unit },
    { label: 'Kategori', sortKey: 'category', cell: (item) => <KategoriBadge category={item.category} /> },
    { label: 'Harga Terbaru', sortKey: 'price', align: 'right', tdClassName: 'px-6 py-4 text-gray-700', cell: (item) => <HargaCell price={item.price} updatedAt={item.priceUpdatedAt} currency /> },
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
      <PageTitle
        title="Data barang"
        description="Kelola master data barang, material, dan stok inventaris PPIC."
        actions={<>
          <ExportExcellButton iconOnly onClick={handleExportCSV} disabled={d.loading || dataBarang.length === 0} />
          {canCreate && (
            <Button onClick={handleMulaiTambah} className="gap-2 px-5">
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Tambah Data</span>
            </Button>
          )}
        </>}
      />

      <div className="flex flex-col">
        <DataBarangToolbar
          searchValue={d.searchQuery}
          onSearchChange={d.setSearchQuery}
          bulkActions={<>
            {canUpdate && (
              <Button type="button" onClick={() => setBulkStokOpen(true)} disabled={selected.size === 0} variant={selected.size > 0 ? 'outline' : 'ghost'} size="lg">
                <ListChecks className="w-4 h-4" />
                {`Atur Stok Minimum${selected.size > 0 ? ` (${selected.size})` : ''}`}
              </Button>
            )}
            {canUploadPhoto && (
              <Button type="button" onClick={() => setBulkOpen(true)} disabled={selected.size === 0} variant={selected.size > 0 ? 'outline' : 'ghost'} size="lg">
                <Images className="w-4 h-4" />
                {`Pasang Foto Massal${selected.size > 0 ? ` (${selected.size})` : ''}`}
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

        {notice && <div className="mx-6 mt-4 p-3 bg-green-50 text-green-700 text-sm rounded-lg">{notice}</div>}

        {error && (
          <div className="mx-6 mt-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg">{error}</div>
        )}

        <DataBarangTable
          rows={dataBarang}
          loading={d.loading}
          columns={columns}
          sort={d.sort}
          onSort={d.toggle}
          selection={showSelection ? {
            selected,
            allSelected: d.allSelected,
            onToggleRow: d.toggleRow,
            onToggleAll: d.toggleAll,
            checkboxClassName: 'w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary',
            revealOnHover: true,
          } : undefined}
          rowClassName={(item) => `${PIN_HOVER} transition-colors group cursor-pointer ${item.id === detailId ? 'bg-primary-tint [--pin-bg:var(--primary-tint)]' : ''}`}
          onRowClick={(item) => setDetailId(item.id)}
          pinLeft={showSelection ? 3 : 2}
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
          footer={(canUpdate || canDelete) ? (
            <div className="flex flex-wrap items-center justify-end gap-2">
              {canDelete && (
                <Button type="button" variant="outline" size="sm" className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => { setDetailId(null); void handleHapus(detailItem.id); }}>
                  Hapus Data
                </Button>
              )}
              {canUpdate && (
                <Button type="button" size="sm" onClick={() => { setDetailId(null); handleEdit(detailItem); }}>
                  Edit Data
                </Button>
              )}
            </div>
          ) : undefined}
        >
          <div className="mb-4"><ItemPhoto item={detailItem} canUpload={canUploadPhoto} onUploaded={reload} /></div>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 text-sm">
            {([
              ['Nama barang', detailItem.name],
              ['Kode barang', detailItem.code ?? '-'],
              ['Kategori', detailItem.category || '-'],
              ['Satuan', detailItem.unit],
              ['Stok', detailItem.stock],
              ['Stok minimum', detailItem.minimumStock ?? '–'],
              ['Harga terbaru', `Rp ${detailItem.price.toLocaleString('id-ID')}`],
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
