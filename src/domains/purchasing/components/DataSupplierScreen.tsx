"use client";

import React, { useState } from 'react';
import { Search, Plus, FileDown } from 'lucide-react';
import { createSupplier, deleteSupplier, listSuppliers, updateSupplier } from '@/domains/purchasing/api';
import type { Pajak, Supplier } from '@/domains/purchasing/types';
import { ApiError } from '@/shared/lib/api-client';
import { useApiData } from '@/shared/lib/use-api-data';
import { useCan } from '@/domains/auth/user-context';
import { useClampPage, usePage } from '@/shared/lib/use-page';
import Pagination from '@/shared/components/Pagination';
import { useSort } from '@/shared/components/SortableTh';
import DataTable from '@/shared/components/DataTable';
import { Button } from '@/components/ui/button';
import ActionMenu from '@/shared/components/ActionMenu';
import ActionIcon from '@/shared/components/ActionIcon';
import Modal from '@/shared/components/Modal';
import { confirmAction } from '@/shared/components/ConfirmHost';
import type { SupplierImportRow } from '@/domains/purchasing/modal/supplier';
import ImportSupplierModal from '@/domains/purchasing/components/ImportSupplierModal';
import ImportSupplierMapping from '@/domains/purchasing/components/ImportSupplierMapping';

export type DataSupplierProps = {
  /** link tombol Detail Barang, khusus divisi */
  detailHref: (id: number) => string;
};

const emptyForm: { code: string; name: string; bank: string; npwp: string; pic: string; phone: string; address: string; pajak: Pajak } = {
  code: '', name: '', bank: '', npwp: '', pic: '', phone: '', address: '', pajak: 'NON_PKP',
};

export default function DataSupplierScreen({ detailHref }: DataSupplierProps) {
  const canCreate = useCan('supplier.create');
  const canUpdate = useCan('supplier.update');
  const canDelete = useCan('supplier.delete');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState("");
  const { sort, toggle, params: sortParams } = useSort();
  const [importOpen, setImportOpen] = useState(false);
  const [pendingSupplier, setPendingSupplier] = useState<SupplierImportRow[] | null>(null);
  const [importNote, setImportNote] = useState('');

  const [actionError, setActionError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  const [page, setPage] = usePage(`${searchTerm}|${JSON.stringify(sortParams)}`);
  const { data: loaded, loading, error: loadError, reload } = useApiData(
    () => listSuppliers({ search: searchTerm || undefined, page, pageSize: 20, ...sortParams }),
    `${searchTerm}|${JSON.stringify(sortParams)}|${page}`,
    "Gagal memuat data supplier.",
  );
  const dataSupplier = loaded?.rows ?? [];
  useClampPage(page, loaded?.total ?? 0, 20, setPage);
  const error = actionError || loadError;

  const handleMulaiTambah = () => {
    setEditingId(null);
    setFormData(emptyForm);
    setModalError("");
    setIsModalOpen(true);
  };

  const handleEdit = (item: Supplier) => {
    setEditingId(item.id);
    setFormData({ code: item.code, name: item.name, bank: item.bank, npwp: item.npwp, pic: item.pic ?? '', phone: item.phone, address: item.address, pajak: item.pajak });
    setModalError("");
    setIsModalOpen(true);
  };

  const handleHapus = async (id: number) => {
    if (!(await confirmAction({ title: 'Apakah Anda yakin ingin menghapus data ini?', confirmLabel: 'Hapus', destructive: true }))) return;
    try {
      await deleteSupplier(id);
      reload();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Gagal menghapus supplier.");
    }
  };

  const handleSimpan = async () => {
    if (!formData.code || !formData.name || !formData.bank || !formData.npwp || !formData.phone || !formData.address) {
      setModalError("Data belum lengkap!");
      return;
    }
    setSaving(true);
    setModalError("");
    try {
      if (editingId) {
        await updateSupplier(editingId, formData);
      } else {
        await createSupplier(formData);
      }
      reload();
      setIsModalOpen(false);
      setEditingId(null);
      setFormData(emptyForm);
    } catch (err) {
      setModalError(err instanceof ApiError ? err.message : "Gagal menyimpan supplier.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
      <div className="flex flex-col justify-start mb-8 gap-2">
        <h1 className="text-xl font-bold tracking-tight text-gray-900 mb-1 uppercase">DATA SUPPLIER</h1>
        <p className="text-gray-500 text-sm">Kelola informasi mitra pemasok dan rincian kontak mereka.</p>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col">
        {/* Table Toolbar */}
        <div className="p-5 border-b border-gray-100 bg-gray-50/50 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4 w-full lg:w-auto">
            <div className="relative w-full max-w-xs">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-4 w-4 text-gray-400" />
              </div>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => { setSearchTerm(e.target.value); }}
                maxLength={100}
                className="block w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-xl leading-5 bg-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary sm:text-sm transition-all shadow-sm"
                placeholder="Cari supplier, npwp, atau kode..."
              />
            </div>
          </div>

          {canCreate && (
            <div className="flex flex-col lg:flex-row items-center gap-2 w-full lg:w-auto shrink-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => { setImportNote(''); setImportOpen(true); }}
                className="w-full lg:w-auto"
              >
                <FileDown className="w-4 h-4" />
                <span>Import Excel</span>
              </Button>
              
              {pendingSupplier && (
                <ImportSupplierMapping
                  rows={pendingSupplier}
                  onClose={() => setPendingSupplier(null)}
                  onDone={(note) => { setPendingSupplier(null); setImportNote(note); reload(); }}
                />
              )}

              <Button
                type="button"
                onClick={handleMulaiTambah}
                className="w-full lg:w-auto"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Data</span>
              </Button>
            </div>
          )}

          {importOpen && (
            <ImportSupplierModal
              onClose={() => setImportOpen(false)}
              onNext={(rows) => {
                setImportOpen(false);
                setPendingSupplier(rows);
              }}
            />
          )}

        </div>

        {importNote && (
          <div className="mx-5 mt-5 p-3 bg-green-50 text-green-700 text-sm rounded-lg">{importNote}</div>
        )}

        {error && (
          <div className="mx-5 mt-5 p-3 bg-red-50 text-red-600 text-sm rounded-lg">{error}</div>
        )}

        {/* Table Container */}
        <div className="overflow-x-auto">
          <DataTable<Supplier>
            rows={dataSupplier}
            rowKey={(item) => item.id}
            loading={loading}
            empty="Belum ada data supplier."
            sort={sort}
            onSort={toggle}
            columns={[
              { key: 'name', label: 'Nama Supplier', sortKey: 'name', className: 'font-bold text-gray-900', render: (item) => item.name },
              { key: 'bank', label: 'Bank', sortKey: 'bank', align: 'center', render: (item) => item.bank },
              { key: 'npwp', label: 'NPWP', sortKey: 'npwp', align: 'center', className: 'font-mono text-xs', render: (item) => item.npwp },
              { key: 'pajak', label: 'Pajak', sortKey: 'pajak', align: 'center', className: 'text-xs', render: (item) => (item.pajak === 'PKP' ? 'PKP' : 'Non PKP') },
              { key: 'pic', label: 'PIC', align: 'center', className: 'text-xs', render: (item) => item.pic || '-' },
              { key: 'phone', label: 'Kontak', sortKey: 'phone', align: 'center', className: 'text-xs', render: (item) => item.phone },
              { key: 'address', label: 'Alamat', sortKey: 'address', clamp: true, render: (item) => item.address },
              { key: 'aksi', label: 'Aksi', align: 'center', render: (item) => (
                <div className="flex items-center justify-center gap-2">
                  <ActionMenu label={`Aksi ${item.name}`} iconOnly showItemLabels items={[
                    { key: 'detail', label: 'Detail Barang', href: detailHref(item.id), icon: <ActionIcon action="detail" /> },
                    { key: 'edit', label: 'Edit', onClick: () => handleEdit(item), icon: <ActionIcon action="edit" />, hidden: !canUpdate },
                    { key: 'delete', label: 'Hapus', onClick: () => { void handleHapus(item.id); }, icon: <ActionIcon action="delete" />, danger: true, hidden: !canDelete },
                  ]} />
                </div>
              ) },
            ]}
          />
        </div>
        <Pagination page={page} pageSize={20} total={loaded?.total ?? 0} onPageChange={setPage} />
      </div>

      {/* Modal Tambah/Edit Data */}
      {isModalOpen && (
        <Modal title="DATA SUPPLIER" size="lg" onClose={() => setIsModalOpen(false)} footer={<>
              <Button variant="outline" onClick={() => setIsModalOpen(false)}>
                Batal
              </Button>
              <Button onClick={handleSimpan} disabled={saving}>
                {saving ? "Menyimpan..." : "Simpan"}
              </Button>
            </>}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5 mb-6">
              <div>
                <label className="block text-base font-medium text-gray-800 mb-2">Kode Supplier</label>
                <input
                  type="text"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                  maxLength={20}
                  placeholder="Masukan kode supplier"
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
                />
              </div>

              <div>
                <label className="block text-base font-medium text-gray-800 mb-2">Nama Supplier</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  maxLength={191}
                  placeholder="Masukan nama supplier"
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
                />
              </div>

              <div>
                <label className="block text-base font-medium text-gray-800 mb-2">Jenis Bank</label>
                <input
                  type="text"
                  value={formData.bank}
                  onChange={(e) => setFormData({ ...formData, bank: e.target.value })}
                  maxLength={100}
                  placeholder="Masukan nama Bank"
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
                />
              </div>

              <div>
                <label className="block text-base font-medium text-gray-800 mb-2">Npwp</label>
                <input
                  type="text"
                  value={formData.npwp}
                  onChange={(e) => setFormData({ ...formData, npwp: e.target.value.replace(/[^\d.\-]/g, "") })}
                  maxLength={50}
                  inputMode="numeric"
                  placeholder="Masukan Npwp"
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
                />
              </div>

              <div>
                <label className="block text-base font-medium text-gray-800 mb-2">Nama PIC</label>
                <input
                  type="text"
                  value={formData.pic}
                  onChange={(e) => setFormData({ ...formData, pic: e.target.value })}
                  maxLength={100}
                  placeholder="Masukan nama PIC"
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
                />
              </div>

              <fieldset>
                <legend className="block text-base font-medium text-gray-800 mb-2">Pajak Vendor</legend>
                <div className="grid grid-cols-2 gap-2">
                  {([['NON_PKP', 'Non PKP'], ['PKP', 'PKP']] as const).map(([value, label]) => (
                    <label key={value} className="flex items-center gap-2 py-2.5 text-gray-800 cursor-pointer">
                      <input
                        type="radio"
                        name="supplier-pajak"
                        value={value}
                        checked={formData.pajak === value}
                        disabled={saving}
                        onChange={() => setFormData((prev) => ({ ...prev, pajak: value }))}
                        className="h-5 w-5 shrink-0 appearance-none rounded-full border-2 border-primary bg-white checked:bg-primary checked:shadow-[inset_0_0_0_3px_white] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60"
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>

              <div>
                <label className="block text-base font-medium text-gray-800 mb-2">Nomor Kontak</label>
                <input
                  type="text"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value.replace(/[^\d\s+\-()]/g, "") })}
                  maxLength={30}
                  inputMode="tel"
                  placeholder="Masukan nomor kontak"
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
                />
              </div>
            </div>

            <div className="mb-6">
              <label htmlFor="supplier-address" className="block text-base font-medium text-gray-800 mb-2">Alamat</label>
              <textarea
                id="supplier-address"
                rows={3}
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                maxLength={255}
                placeholder="Masukan alamat"
                className="w-full resize-y px-4 py-2.5 border border-gray-300 rounded-lg placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
              />
            </div>

            {modalError && (
              <div className="mb-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg">{modalError}</div>
            )}
        </Modal>
      )}

    </div>
  );
}
