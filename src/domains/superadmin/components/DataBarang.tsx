"use client";

import { useSavedRow } from '@/shared/hooks/useSavedRow';
import { ItemPhotoPanel } from '@/domains/inventory/components/ItemPhoto';
import StockNotificationDetail from '@/domains/inventory/components/data-barang/StockNotificationDetail';

import StokMinimumCell from '@/domains/inventory/components/data-barang/StokMinimumCell';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useAuthUser, useCan } from '@/domains/auth/user-context';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Images, Trash2, Truck, X } from 'lucide-react';
import { adjustItemStock, assignItemLocation, deleteItem, updateItem } from '@/domains/inventory/api';
import type { ItemListRow, UpdateItemInput } from '@/domains/inventory/types';
import { ApiError } from '@/shared/lib/api-client';
import { randomId } from '@/shared/lib/random-id';
import { ExportExcellButton } from '@/shared/components/Tombol';
import Pagination from '@/shared/components/Pagination';
import { ImportExcelButton, addReferenceColumns } from '@/shared/components/ImportExcelButton';
import ImportBarangMapping from './ImportBarangMapping';
const BulkPhotoModal = dynamic(() => import('@/domains/inventory/components/BulkPhotoModal'), { ssr: false });
import BarangFilterPanel, { countActiveFilters } from '@/domains/inventory/components/BarangFilterPanel';
import EditModeBar, { useBatchEdit } from '@/shared/components/EditModeBar';
import { useUnsavedChanges } from '@/shared/hooks/useUnsavedChanges';
import { kodeKategoriNotice, type CodeChange } from '@/domains/inventory/item-code-notice';
import { ITEM_PRESETS, useDataBarang, useItemDetail } from '@/domains/inventory/components/data-barang/useDataBarang';
import DataBarangTable, { type BarangColumn, HargaCell, KategoriBadge, StokCell } from '@/domains/inventory/components/data-barang/DataBarangTable';
import DataBarangToolbar from '@/domains/inventory/components/data-barang/DataBarangToolbar';
import { useBulkSupplierAction, type SupplierMappingResult } from '@/domains/inventory/components/data-barang/useBulkSupplierAction';
import SelectField from '@/shared/components/SelectField';
import DetailSheet from '@/shared/components/DetailSheet';
import { useDetailParam } from "@/shared/hooks/useDetailParam";
import { Button } from '@/components/ui/button';
import { PIN_HOVER, PIN_TINT } from '@/shared/components/table-styles';
import AdjustStokModal from '@/domains/inventory/components/data-barang/modals/AdjustStokModal';
import { MasterData, mstrDataTemplateExample, mstrDataTemplateHeaders, type MasterDataImportRow, MAX_IMPORT_ROWS } from '@/domains/inventory/components/data-barang/modals/ImportMasterData';
import { confirmAction } from '@/shared/components/ConfirmHost';
import PageTitle from '@/shared/components/PageTitle';

export { MasterData, mstrDataTemplateExample, mstrDataTemplateHeaders };
export type { MasterDataImportRow };

const cellInput = 'w-full min-w-28 border border-gray-200 rounded-lg py-1.5 px-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary';
const idText = (v: number | null) => (v === null ? '' : String(v));

// Layar Data Barang Superadmin: sama dengan Gudang, ditambah edit massal inline, ganti kode, hapus, sesuaikan stok, dan import Excel master data.

// Same format as the total on the item detail page
const rupiah = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
export default function DataBarangGudang() {
  const canCreate = useCan('item.create');
  const canAssign = useCan('item.assign-location');
  const canAdjust = useCan('item.adjust-stock');
  const canDelete = useCan('item.delete');
  const canView = useCan('item.view');
  const router = useRouter();
  // BE allows recode for a superadmin only; no user in context means the route guard already let us in, as in useCan
  const isSuperadmin = useAuthUser()?.isSuperadmin ?? true;
  const canUpdate = useCan('item.update');
  const canSetPrice = useCan('item.set-price');
  const canSetSupplier = useCan('item.set-supplier');
  const canUploadPhoto = useCan('item.upload-photo');
  const canAssignSupplier = canUpdate && canSetSupplier;
  // Pilihan baris dipakai Edit Supplier dan Pasang Foto Massal.
  const canSelect = canUploadPhoto || canAssignSupplier;
  const edit = useBatchEdit();
  useUnsavedChanges(edit.dirty > 0); // edit massal bertahan antar halaman/filter; yang hilang hanya saat meninggalkan layar
  const seen = useRef(new Map<number, ItemListRow>()); // semua baris yang pernah tampil, untuk menyimpan perubahan dari halaman lain
  const d = useDataBarang();
  const { dataBarang, total, selected, setSelected, clearSelection, toggleRow, toggleAll, allSelected, reload, loaded, locations, suppliers, categories, units, locationCode, debouncedSearch, filters } = d;

  const { detailNo: detailId, show: setDetailId } = useDetailParam();
  const [pendingImport, setPendingImport] = useState<MasterDataImportRow[]>([]);
  const [importNote, setImportNote] = useState('');
  const [actionError, setActionError] = useState('');
  const [supplierNotice, setSupplierNotice] = useState<{ text: string; failed: boolean } | null>(null);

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

  const supplierAction = useBulkSupplierAction({
    selected,
    suppliers,
    canAssignSupplier,
    onFinished: handleSupplierFinished,
  });

  const [isStockModalOpen, setIsStockModalOpen] = useState(false);
  const [stockItem, setStockItem] = useState<ItemListRow | null>(null);
  // Satu key per penyesuaian: dipakai ulang saat retry, ganti kalau isinya berubah
  const stockKey = useRef({ key: '', payload: '' });
  const [stockDelta, setStockDelta] = useState("");
  const [stockReason, setStockReason] = useState("");
  const [stockSaving, setStockSaving] = useState(false);
  const [stockError, setStockError] = useState("");

  const saved = useSavedRow();
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkUploaded, setBulkUploaded] = useState(false); // centangan dikosongkan hanya bila sudah ada upload
  useEffect(() => {
    loaded?.rows.forEach((r) => seen.current.set(r.id, r));
  }, [loaded]);

  // Simpan perubahan satu barang: data master lewat PUT /items/:id, lokasi lewat assign-location.
  // Kode dari BE dibandingkan dengan kode sebelum simpan untuk notifikasi perubahan kategori.
  const simpanSemua = () => {
    const codeChanges: CodeChange[] = [];
    const savedIds: number[] = [];
    edit.save(async (id, patch) => {
      const before = seen.current.get(id);
      if (!before) return;
      const input: UpdateItemInput = {};
      if ('name' in patch) input.name = patch.name.trim();
      if ('detail' in patch) input.detail = patch.detail.trim() || null;
      if ('category' in patch) input.category = patch.category;
      if ('unit' in patch) input.unit = patch.unit;
      if ('price' in patch) input.price = Number(patch.price);
      if ('supplierId' in patch) input.supplierId = patch.supplierId === '' ? null : Number(patch.supplierId);
      if (input.name === '') throw new Error('Nama barang wajib diisi.');
      if (input.price !== undefined && (!Number.isInteger(input.price) || input.price < 0)) throw new Error('Harga harus bilangan bulat 0 atau lebih.');
      if (Object.keys(input).length > 0) {
        const updated = await updateItem(id, input);
        if (input.category !== undefined && input.category !== before.category) codeChanges.push({ from: before.code, to: updated.code });
      }
      if ('locationId' in patch && patch.locationId) {
        await assignItemLocation(id, { locationId: Number(patch.locationId) });
      }
      savedIds.push(id);
    }, () => {
      reload();
      if (savedIds.length) saved.flash(savedIds);
      const note = kodeKategoriNotice(codeChanges);
      if (note) setImportNote(note);
    });
  };

  // Untuk barang dobel/salah input, satu per satu (sengaja tanpa hapus massal). BE menolak (409) barang yang sudah
  // dipakai transaksi atau punya riwayat harga supplier, supaya kartu stok tidak putus.
  const handleHapus = async (item: ItemListRow) => {
    if (!(await confirmAction({ title: `Hapus barang "${item.name}"${item.code ? ` (${item.code})` : ''}?`, description: 'Tindakan ini tidak bisa dibatalkan.', confirmLabel: 'Hapus', destructive: true }))) return;
    setActionError('');
    setImportNote('');
    try {
      await deleteItem(item.id);
      setSelected((prev) => { const next = new Map(prev); next.delete(item.id); return next; });
      setImportNote(`Barang "${item.name}" dihapus.`);
      reload();
    } catch (err) {
      setActionError(err instanceof ApiError && err.status === 409
        ? `Barang "${item.name}" tidak bisa dihapus karena sudah dipakai transaksi.`
        : err instanceof Error ? err.message : 'Gagal menghapus barang.');
    }
  };

  // TEMP(hapus-semua): sementara untuk membersihkan data produksi; hapus blok ini, tombolnya, dan test-nya setelah selesai.
  // Menghapus semua barang sesuai pencarian/filter aktif (tanpa filter = semua barang). Barang yang sudah dipakai transaksi ditolak BE (409).
  const [deletingAll, setDeletingAll] = useState('');
  const handleHapusSemua = async () => {
    const scope = debouncedSearch || countActiveFilters(filters) ? ' sesuai pencarian/filter' : '';
    if (!(await confirmAction({ title: `Hapus semua ${total} barang${scope}?`, description: 'Tindakan ini tidak bisa dibatalkan.', confirmLabel: 'Hapus semua', destructive: true, typeToConfirm: 'HAPUS' }))) return;
    setActionError('');
    setImportNote('');
    let deleted = 0;
    let inUse = 0;
    const errors: string[] = [];
    try {
      const rows = dataBarang;
      for (const [n, r] of rows.entries()) {
        setDeletingAll(`Menghapus ${n + 1}/${rows.length}...`);
        try {
          await deleteItem(r.id);
          deleted++;
        } catch (err) {
          if (err instanceof ApiError && err.status === 409) inUse++;
          else errors.push(`${r.code ?? r.name}: ${err instanceof Error ? err.message : 'gagal'}`);
        }
      }
    } catch (err) {
      errors.push(err instanceof Error ? err.message : 'Gagal memuat daftar barang.');
    } finally {
      setDeletingAll('');
      setSelected(new Map());
      reload();
    }
    setImportNote(`${deleted} barang dihapus.${inUse ? ` ${inUse} barang dilewati karena sudah dipakai transaksi.` : ''}`);
    if (errors.length) setActionError(`${errors.length} barang gagal dihapus: ${errors.slice(0, 5).join('; ')}${errors.length > 5 ? '; ...' : ''}`);
  };

  const openStockModal = (item: ItemListRow) => {
    setStockItem(item);
    stockKey.current = { key: '', payload: '' };
    setStockDelta("");
    setStockReason("");
    setStockError("");
    setIsStockModalOpen(true);
  };

  const handleSimpanStok = async () => {
    const delta = Number(stockDelta.replace(',', '.'));
    if (!stockItem || !stockDelta || Number.isNaN(delta) || delta === 0 || !stockReason) {
      setStockError("Isi jumlah perubahan (boleh negatif) dan alasan.");
      return;
    }
    setStockSaving(true);
    setStockError("");
    try {
      const payload = `${stockItem.id}|${delta}|${stockReason}`;
      if (!stockKey.current.key || stockKey.current.payload !== payload) stockKey.current = { key: randomId(), payload };
      await adjustItemStock(stockItem.id, { delta, reason: stockReason }, stockKey.current.key);
      stockKey.current = { key: '', payload: '' };
      reload();
      setIsStockModalOpen(false);
    } catch (err) {
      setStockError(err instanceof ApiError ? err.message : "Gagal menyesuaikan stok.");
    } finally {
      setStockSaving(false);
    }
  };

  const referenceLists = () => ({
    'Daftar Kategori': categories,
    'Daftar Satuan': units,
    'Daftar Lokasi': locations.map((l) => l.code),
    ...(canSetSupplier ? { 'Daftar Supplier': suppliers.map((x) => x.name) } : {}),
  });

  // Semua barang sesuai pencarian/filter aktif sudah dimuat, jadi export mencakup seluruhnya.
  const handleExportExcel = async () => {
    setActionError('');
    try {
      const [XLSX, rows] = await Promise.all([
        import('xlsx'),
        Promise.resolve(dataBarang),
      ]);
      // Kode Barang (internal) dibuat sistem; ikut di-export sebagai info, diabaikan saat import
      const headers = [...mstrDataTemplateHeaders, 'Kode Barang'];
      const data = rows.map((i) => [i.externalCode ?? '', i.name, i.detail ?? '', i.category, i.unit, i.locationCode ?? '', i.supplierName ?? '', i.price, i.stock, i.code ?? '']);
      const sheet = XLSX.utils.aoa_to_sheet([headers, ...data]);
      addReferenceColumns(XLSX, sheet, headers.length, referenceLists());
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, sheet, 'Data Barang');
      XLSX.writeFile(book, 'Data_Barang_Gudang.xlsx');
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Gagal export data barang.');
    }
  };

  const setF = (item: ItemListRow, key: string, original: string) => (e: ChangeEvent<HTMLInputElement>) => edit.set(item.id, key, e.target.value, original);

  const columns: BarangColumn[] = [
    { label: 'Nama barang', sortKey: 'name', width: 260, cell: (item) => (
      <div className="flex flex-col">
        {edit.editing && canUpdate ? (
          <input aria-label={`Nama ${item.name}`} className={cellInput} maxLength={191} value={edit.value(item.id, 'name', item.name)} onChange={setF(item, 'name', item.name)} />
        ) : (
          <span className="font-medium text-gray-800 whitespace-normal break-words">{item.name}</span>
        )}
        {edit.errors[item.id] && <span className="text-xs text-red-600 mt-0.5 whitespace-normal">{edit.errors[item.id]}</span>}
      </div>
    ) },
    { label: 'Kode barang', tdClassName: 'px-6 py-4 font-mono text-xs text-gray-500', cell: (item) => item.code ?? '-' },
    { label: 'Stok', sortKey: 'stock', cell: (item) => <StokCell stock={item.stock} /> },
    { label: 'Stok minimum', cell: (item) => <StokMinimumCell item={item} onSaved={reload} /> },
    { label: 'Satuan', tdClassName: 'px-6 py-4 text-gray-600', cell: (item) => item.unit },
    { label: 'Kategori', sortKey: 'category', cell: (item) => (
      edit.editing && canUpdate ? (
        <SelectField aria-label={`Kategori ${item.name}`} className={cellInput} value={edit.value(item.id, 'category', item.category)} onValueChange={(v) => edit.set(item.id, 'category', v, item.category)}
          options={[...new Set([item.category, ...categories])].map((c) => ({ value: c, label: c }))} />
      ) : (
        <KategoriBadge category={item.category} />
      )
    ) },
    { label: 'Harga terbaru', sortKey: 'price', align: 'right', tdClassName: 'px-6 py-4 text-right text-gray-700', cell: (item) => (
      edit.editing && canSetPrice ? (
        <input aria-label={`Harga ${item.name}`} inputMode="numeric" className={`${cellInput} min-w-24 text-right`} maxLength={9} value={edit.value(item.id, 'price', String(item.price))} onChange={(e) => edit.set(item.id, 'price', e.target.value.replace(/\D/g, ''), String(item.price))} />
      ) : <HargaCell price={item.price} updatedAt={item.priceUpdatedAt} currency />
    ) },
    { label: 'Nilai stok', align: 'right', tdClassName: 'px-6 py-4 text-right text-gray-700', cell: (item) => <span>{item.stockValue == null ? '-' : rupiah.format(item.stockValue)}</span> },
    // Lokasi: dipilih langsung di barisnya
    { label: 'Lokasi', sortKey: 'locationCode', cell: (item) => (
      edit.editing && canAssign ? (
        <SelectField aria-label={`Lokasi ${item.name}`} className={cellInput} placeholder="Belum ada lokasi" value={edit.value(item.id, 'locationId', idText(item.locationId))} onValueChange={(v) => edit.set(item.id, 'locationId', v, idText(item.locationId))}
          options={locations.map((loc) => ({ value: String(loc.id), label: loc.description ? `${loc.code} · ${loc.description}` : loc.code }))} />
      ) : (
        <span className="inline-flex items-center gap-1 text-gray-600 font-medium">
          <div className="w-1.5 h-1.5 rounded-full bg-primary"></div>
          {locationCode(item.locationId)}
        </span>
      )
    ) },
  ];

  // Barang yang detailnya terbuka di panel kanan (diambil dari baris daftar, tanpa panggilan API baru).
  const detailIndex = detailId === null ? -1 : dataBarang.findIndex((it) => it.id === detailId);
  const fetchedItem = useItemDetail(detailId, dataBarang);
  const detailItem = detailIndex >= 0 ? dataBarang[detailIndex] : fetchedItem;
  const showFooter = canAdjust || canDelete || canView;

  return (
    <div className="flex flex-col">
      <StockNotificationDetail />
      {supplierAction.modal}
      <PageTitle title="Data barang"
        actions={<>
          {canCreate && (
            <ImportExcelButton
              templateHeaders={mstrDataTemplateHeaders}
              templateExample={mstrDataTemplateExample}
              templateFilename="Template_Import_Barang.xlsx"
              templateReference={referenceLists()}
              parseRow={MasterData}
              maxRows={MAX_IMPORT_ROWS}
              previewColumns={[
                { header: 'Nama Barang', value: (r) => r.name },
                { header: 'Kode Bawaan', value: (r) => r.code },
                { header: 'Keterangan Barang', value: (r) => r.detail },
                { header: 'Kategori', value: (r) => r.category },
                { header: 'Satuan', value: (r) => r.unit },
                { header: 'Lokasi', value: (r) => r.locationCode },
                { header: 'Harga', value: (r) => r.price },
                { header: 'Stok', value: (r) => r.stock },
              ]}
              saveLabel="Lanjut ke mapping"
              onSave={async (rows) => setPendingImport(rows)}
            />
          )}
          <ExportExcellButton iconOnly onClick={handleExportExcel} />
        </>}
      />

      <div className="list-card">
        <DataBarangToolbar tableId="superadmin.data-barang"
          searchValue={d.searchQuery}
          onSearchChange={d.setSearchQuery}
          filters={<>
            <BarangFilterPanel value={d.filters} onChange={d.setFilters} categories={categories} units={units} suppliers={suppliers} locations={locations} />
            {d.preset && (
              <button type="button" onClick={d.clearPreset} aria-label={`Hapus filter ${ITEM_PRESETS[d.preset].label}`} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary-tint px-3 text-sm font-medium text-primary">
                {ITEM_PRESETS[d.preset].label} <X className="size-3.5" />
              </button>
            )}
          </>}
          selection={{
            count: selected.size,
            onClear: clearSelection,
            selectAll: { total, onSelectAll: d.selectAllResults },
            actions: <>
              {canAssignSupplier && (
                <Button type="button" variant="outline" size="lg" onClick={supplierAction.open}>
                  <Truck className="w-4 h-4" />
                  Edit supplier
                </Button>
              )}
              {canUploadPhoto && (
                <Button type="button" variant="outline" size="lg" onClick={() => setBulkOpen(true)}>
                  <Images className="w-4 h-4" />
                  Pasang foto massal
                </Button>
              )}
            </>,
          }}
          trailing={<>
            {isSuperadmin && canDelete && total > 0 && (
              // TEMP(hapus-semua): sementara untuk membersihkan data produksi; hapus tombol ini dan test-nya setelah selesai.
              <Button type="button" variant="outline" size="lg" onClick={handleHapusSemua} disabled={!!deletingAll} className="text-red-600 hover:text-red-700">
                <Trash2 className="w-4 h-4" />
                {`Hapus semua (${total})`}
              </Button>
            )}
            {(canUpdate || canAssign) && <EditModeBar editing={edit.editing} dirty={edit.dirty} saving={edit.saving} onToggle={edit.toggle} onSave={simpanSemua} onCancel={edit.cancel} />}
          </>}
        />

        {pendingImport.length > 0 && (
          <ImportBarangMapping
            rows={pendingImport}
            canSetSupplier={canSetSupplier}
            options={{ suppliers: suppliers.map((x) => x.name), categories, units, locations: locations.map((l) => l.code) }}
            onClose={() => setPendingImport([])}
            onDone={(note) => { setPendingImport([]); setImportNote(note); reload(); }}
          />
        )}

        {importNote && <div className="mx-4 mt-4 p-3 bg-green-50 text-green-700 text-sm rounded-lg">{importNote}</div>}

        {supplierNotice && (
          <div
            role="status"
            className={`mx-4 mt-4 p-3 text-sm rounded-lg ${supplierNotice.failed ? 'bg-amber-50 text-amber-700' : 'bg-green-50 text-green-700'}`}
          >
            {supplierNotice.text}
          </div>
        )}

        {deletingAll && <div role="status" className="mx-4 mt-4 p-3 bg-amber-50 text-amber-700 text-sm rounded-lg">{deletingAll}</div>}

        {(d.error || actionError) && (
          <div className="mx-4 mt-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg">{d.error || actionError}</div>
        )}

        {/* Table container */}
        <DataBarangTable tableId="superadmin.data-barang"
          rows={d.pageRows}
          loading={d.loading}
          columns={columns}
          sort={d.sort}
          onSort={d.toggle}
          photo={{ canUpload: canUploadPhoto, onUploaded: reload }}
          selection={canSelect ? {
            selected,
            allSelected,
            onToggleRow: toggleRow,
            onToggleAll: toggleAll,
            checkboxClassName: 'w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary',
            revealOnHover: true,
          } : undefined}
          // Mode edit memakai kolom isian; klik baris membuka panel hanya di luar mode edit.
          onRowClick={edit.editing ? undefined : (item) => setDetailId(item.id)}
          rowClassName={(item) => `${saved.rowClass(item.id) ?? ''} ${edit.isDirty(item.id) ? 'bg-amber-50 [--pin-bg:#fffbeb]' : item.id === detailId ? PIN_TINT : PIN_HOVER} transition-colors group${edit.editing ? '' : ' cursor-pointer'}`}
          pinLeft={(canSelect ? 1 : 0) + 2}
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
          footer={showFooter ? (
            <div className="flex flex-wrap items-center justify-end gap-2">
              {canDelete && (
                <Button type="button" variant="outline" size="sm" className="mr-auto border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => { setDetailId(null); void handleHapus(detailItem); }}>
                  <Trash2 className="h-3.5 w-3.5" /> Hapus barang
                </Button>
              )}
              {canAdjust && (
                <Button type="button" variant="outline" size="sm" onClick={() => { setDetailId(null); openStockModal(detailItem); }}>
                  Sesuaikan stok
                </Button>
              )}
              {canView && (
                <Button type="button" size="sm" onClick={() => router.push(`/dashboard/superadmin/master/data-barang/${detailItem.id}`)}>
                  Buka halaman detail
                </Button>
              )}
            </div>
          ) : undefined}
        >
          <ItemPhotoPanel item={detailItem} canUpload={canUploadPhoto} onChanged={reload} />
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 text-sm">
            {([
              ['Nama barang', detailItem.name],
              ['Kode barang', detailItem.code ?? '-'],
              ['Kategori', detailItem.category || '-'],
              ['Satuan', detailItem.unit],
              ['Stok', detailItem.stock],
              ['Stok minimum', detailItem.minimumStock ?? '–'],
              ['Harga terbaru', `Rp ${detailItem.price.toLocaleString('id-ID')}`],
              ['Nilai stok', detailItem.stockValue == null ? '-' : rupiah.format(detailItem.stockValue)],
              ['Supplier', detailItem.supplierName ?? '-'],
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
        <BulkPhotoModal
          items={[...selected.values()]}
          onClose={() => { setBulkOpen(false); if (bulkUploaded) setSelected(new Map()); setBulkUploaded(false); }}
          onDone={() => { setBulkUploaded(true); reload(); }}
        />
      )}

      {isStockModalOpen && stockItem && (
        <AdjustStokModal
          item={stockItem}
          delta={stockDelta}
          setDelta={setStockDelta}
          reason={stockReason}
          setReason={setStockReason}
          error={stockError}
          saving={stockSaving}
          onSave={handleSimpanStok}
          onClose={() => setIsStockModalOpen(false)}
        />
      )}
    </div>
  );
}
