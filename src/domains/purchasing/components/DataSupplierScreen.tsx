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
import { Button, buttonVariants } from '@/components/ui/button';
import Link from 'next/link';
import DetailSheet from '@/shared/components/DetailSheet';
import TableFooter from '@/shared/components/TableFooter';
import { FORM_ERROR, FORM_FOOTER, INPUT, LABEL, TEXTAREA } from '@/shared/components/form-styles';
import Modal from '@/shared/components/Modal';
import { confirmAction } from '@/shared/components/ConfirmHost';
import type { SupplierImportRow } from '@/domains/purchasing/modal/supplier';
import ImportSupplierModal from '@/domains/purchasing/components/ImportSupplierModal';
import ImportSupplierMapping from '@/domains/purchasing/components/ImportSupplierMapping';
import PageTitle from '@/shared/components/PageTitle';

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
  // Supplier yang detailnya terbuka di panel kanan (dari baris daftar, tanpa panggilan API baru).
  const [detailId, setDetailId] = useState<number | null>(null);

  const [page, setPage] = usePage(`${searchTerm}|${JSON.stringify(sortParams)}`);
  const { data: loaded, loading, error: loadError, reload } = useApiData(
    () => listSuppliers({ search: searchTerm || undefined, page, pageSize: 20, ...sortParams }),
    `${searchTerm}|${JSON.stringify(sortParams)}|${page}`,
    "Gagal memuat data supplier.",
  );
  const dataSupplier = loaded?.rows ?? [];
  useClampPage(page, loaded?.total ?? 0, 20, setPage);
  const error = actionError || loadError;
  const detailIndex = detailId === null ? -1 : dataSupplier.findIndex((it) => it.id === detailId);
  const detail = detailIndex >= 0 ? dataSupplier[detailIndex] : null;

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
      setDetailId(null);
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
    <div className="-m-4 md:-m-6 flex flex-col animate-in fade-in duration-500">
      <PageTitle title="Data supplier" description="Kelola informasi mitra pemasok dan rincian kontak mereka." />

      <div className="flex flex-col">
        <div className="px-6 py-3 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative max-w-md w-full">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-4 w-4 text-gray-400" />
            </div>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); }}
              maxLength={100}
              className="block w-full pl-10 pr-3 py-1.5 border border-gray-200 rounded-lg leading-5 bg-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary sm:text-sm transition-all h-9"
              placeholder="Cari supplier, npwp, atau kode..."
            />
          </div>

          {canCreate && (
            <div className="flex flex-wrap items-center gap-2 sm:justify-end">
              <Button type="button" variant="outline" onClick={() => { setImportNote(''); setImportOpen(true); }}>
                <FileDown className="w-4 h-4" />
                <span>Impor Excel</span>
              </Button>

              {pendingSupplier && (
                <ImportSupplierMapping
                  rows={pendingSupplier}
                  onClose={() => setPendingSupplier(null)}
                  onDone={(note) => { setPendingSupplier(null); setImportNote(note); reload(); }}
                />
              )}

              <Button type="button" onClick={handleMulaiTambah}>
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
          <div className="mx-6 mt-4 p-3 bg-green-50 text-green-700 text-sm rounded-lg">{importNote}</div>
        )}

        {error && (
          <div className="mx-6 mt-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg">{error}</div>
        )}

        <div className="overflow-x-auto">
          <DataTable<Supplier>
            className="min-w-250 whitespace-nowrap"
            pinLeft={1}
            rows={dataSupplier}
            rowKey={(item) => item.id}
            loading={loading}
            empty="Belum ada data supplier."
            sort={sort}
            onSort={toggle}
            onRowClick={(item) => setDetailId(item.id)}
            rowClassName={(item) => item.id === detailId ? 'bg-primary-tint [--pin-bg:var(--primary-tint)] shadow-[inset_3px_0_0_var(--primary)]' : undefined}
            columns={[
              { key: 'name', label: 'Nama Supplier', width: '240px', sortKey: 'name', className: 'font-semibold text-gray-900 whitespace-normal wrap-break-word', render: (item) => item.name },
              { key: 'bank', label: 'Bank', sortKey: 'bank', align: 'center', render: (item) => item.bank },
              { key: 'npwp', label: 'NPWP', sortKey: 'npwp', align: 'center', className: 'font-mono text-xs', render: (item) => item.npwp },
              { key: 'pajak', label: 'Pajak', sortKey: 'pajak', align: 'center', className: 'text-xs', render: (item) => (item.pajak === 'PKP' ? 'PKP' : 'Non PKP') },
              { key: 'pic', label: 'PIC', align: 'center', className: 'text-xs', render: (item) => item.pic || '-' },
              { key: 'phone', label: 'Kontak', sortKey: 'phone', align: 'center', className: 'text-xs', render: (item) => item.phone },
              { key: 'address', label: 'Alamat', sortKey: 'address', clamp: true, render: (item) => item.address },
            ]}
          />
        </div>
        <Pagination page={page} pageSize={20} total={loaded?.total ?? 0} onPageChange={setPage} />
        <TableFooter total={loaded?.total ?? 0} unit="supplier" className="px-6 py-2" />
      </div>

      {detail && (
        <DetailSheet
          open
          onOpenChange={(open) => { if (!open) setDetailId(null); }}
          title={detail.name}
          subtitle={detail.code}
          position={{ index: detailIndex, total: dataSupplier.length }}
          onPrev={detailIndex > 0 ? () => setDetailId(dataSupplier[detailIndex - 1].id) : undefined}
          onNext={detailIndex < dataSupplier.length - 1 ? () => setDetailId(dataSupplier[detailIndex + 1].id) : undefined}
          footer={
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Link href={detailHref(detail.id)} className={buttonVariants({ variant: 'outline', size: 'sm' })}>Detail Barang</Link>
              {canDelete && (
                <Button type="button" variant="outline" size="sm" className="border-red-200 text-red-600 hover:bg-red-50" onClick={() => { void handleHapus(detail.id); }}>Hapus</Button>
              )}
              {canUpdate && (
                <Button type="button" size="sm" onClick={() => { setDetailId(null); handleEdit(detail); }}>Edit</Button>
              )}
            </div>
          }
        >
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 text-sm">
            {([
              ['Kode supplier', detail.code],
              ['Nama supplier', detail.name],
              ['Bank', detail.bank],
              ['NPWP', detail.npwp],
              ['Pajak', detail.pajak === 'PKP' ? 'PKP' : 'Non PKP'],
              ['PIC', detail.pic || '-'],
              ['Kontak', detail.phone],
            ] as const).map(([k, v]) => (
              <div key={k} className="flex flex-col">
                <dt className="text-gray-500">{k}</dt>
                <dd className="font-semibold text-gray-900 break-words">{v}</dd>
              </div>
            ))}
            <div className="flex flex-col sm:col-span-2">
              <dt className="text-gray-500">Alamat</dt>
              <dd className="font-semibold text-gray-900 whitespace-pre-wrap break-words">{detail.address}</dd>
            </div>
          </dl>
        </DetailSheet>
      )}

      {/* Modal Tambah/Edit Data */}
      {isModalOpen && (
        <Modal title="Data supplier" size="lg" onClose={() => setIsModalOpen(false)}>
          <form onSubmit={(e) => { e.preventDefault(); void handleSimpan(); }} noValidate>
          <fieldset disabled={saving} className="min-w-0 border-0 p-0 m-0">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 mb-4">
              <div>
                <label htmlFor="supplier-code" className={LABEL}>Kode Supplier</label>
                <input
                  id="supplier-code"
                  type="text"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                  maxLength={20}
                  placeholder="Masukan kode supplier"
                  className={INPUT}
                />
              </div>

              <div>
                <label htmlFor="supplier-name" className={LABEL}>Nama Supplier</label>
                <input
                  id="supplier-name"
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  maxLength={191}
                  placeholder="Masukan nama supplier"
                  className={INPUT}
                />
              </div>

              <div>
                <label htmlFor="supplier-bank" className={LABEL}>Jenis Bank</label>
                <input
                  id="supplier-bank"
                  type="text"
                  value={formData.bank}
                  onChange={(e) => setFormData({ ...formData, bank: e.target.value })}
                  maxLength={100}
                  placeholder="Masukan nama Bank"
                  className={INPUT}
                />
              </div>

              <div>
                <label htmlFor="supplier-npwp" className={LABEL}>Npwp</label>
                <input
                  id="supplier-npwp"
                  type="text"
                  value={formData.npwp}
                  onChange={(e) => setFormData({ ...formData, npwp: e.target.value.replace(/[^\d.\-]/g, "") })}
                  maxLength={50}
                  inputMode="numeric"
                  placeholder="Masukan Npwp"
                  className={INPUT}
                />
              </div>

              <div>
                <label htmlFor="supplier-pic" className={LABEL}>Nama PIC</label>
                <input
                  id="supplier-pic"
                  type="text"
                  value={formData.pic}
                  onChange={(e) => setFormData({ ...formData, pic: e.target.value })}
                  maxLength={100}
                  placeholder="Masukan nama PIC"
                  className={INPUT}
                />
              </div>

              <fieldset>
                <legend className={LABEL}>Pajak Vendor</legend>
                <div className="grid grid-cols-2 gap-2">
                  {([['NON_PKP', 'Non PKP'], ['PKP', 'PKP']] as const).map(([value, label]) => (
                    <label key={value} className="flex items-center gap-2 h-10 text-sm text-gray-800 cursor-pointer">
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
                <label htmlFor="supplier-phone" className={LABEL}>Nomor Kontak</label>
                <input
                  id="supplier-phone"
                  type="text"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value.replace(/[^\d\s+\-()]/g, "") })}
                  maxLength={30}
                  inputMode="tel"
                  placeholder="Masukan nomor kontak"
                  className={INPUT}
                />
              </div>
            </div>

            <div className="mb-4">
              <label htmlFor="supplier-address" className={LABEL}>Alamat</label>
              <textarea
                id="supplier-address"
                rows={3}
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                maxLength={255}
                placeholder="Masukan alamat"
                className={`${TEXTAREA} resize-y`}
              />
            </div>

            {modalError && (
              <div role="alert" className={FORM_ERROR}>{modalError}</div>
            )}
            <div className={FORM_FOOTER}>
              <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Menyimpan..." : "Simpan"}
              </Button>
            </div>
          </fieldset>
          </form>
        </Modal>
      )}

    </div>
  );
}
