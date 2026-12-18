"use client";

import StatusBadge from '@/shared/components/StatusBadge';
import { usePageSize } from '@/shared/lib/use-page-size';
import DataTable from '@/shared/components/DataTable';
import { Button } from '@/components/ui/button';
import React, { useState } from 'react';
import { useCan } from '@/domains/auth/user-context';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Plus } from 'lucide-react';
import type { PenawaranApiStatus } from '@/domains/ppic/types';
import { createPenawaran, listPenawaran } from '@/domains/ppic/api';
import { estimasiPenawaranPath, penawaranBasePath, STATUS_UI } from '@/domains/ppic/data/penawaran-harga';
import { ApiError } from '@/shared/lib/api-client';
import { INPUT, LABEL } from '@/shared/components/form-styles';
import Modal from '@/shared/components/Modal';
import Pagination from '@/shared/components/Pagination';
import { useApiData } from '@/shared/lib/use-api-data';
import PageTitle from '@/shared/components/PageTitle';
import ListToolbar from '@/shared/components/ListToolbar';
import SelectField from '@/shared/components/SelectField';

const actionButtonClass = 'w-14 py-1 text-sm font-medium text-center rounded-md transition-colors';

export default function PenawaranHargaPPIC() {
  const pageSize = usePageSize();
  const canCreate = useCan('penawaran-harga.create');
  const router = useRouter();
  const base = penawaranBasePath(usePathname());
  const [searchQuery, setSearchQuery] = useState('');
  const [status, setStatus] = useState<'' | PenawaranApiStatus>('');
  const filterKey = `${searchQuery.trim()}|${status}`;
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const page = pageState.key === filterKey ? pageState.page : 1;
  const { data: result, loading, error } = useApiData(
    () => listPenawaran({ search: searchQuery.trim() || undefined, status: status || undefined, page, pageSize }),
    `${filterKey}|${page}`,
    'Gagal memuat penawaran harga.',
  );
  const data = result?.rows ?? [];

  // State pop up Tambah Data
  const [showModal, setShowModal] = useState(false);
  const [namaClient, setNamaClient] = useState('');
  const [namaProjek, setNamaProjek] = useState('');
  const [modalError, setModalError] = useState('');
  const [saving, setSaving] = useState(false);

  const bukaModal = () => {
    setNamaClient('');
    setNamaProjek('');
    setModalError('');
    setShowModal(true);
  };

  const tutupModal = () => setShowModal(false);

  const handleSimpan = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const client = namaClient.trim();
    const proyek = namaProjek.trim();
    if (client === '' || proyek === '') {
      setModalError('Nama client dan nama projek wajib diisi.');
      return;
    }
    setSaving(true);
    setModalError('');
    try {
      const created = await createPenawaran({ namaClient: client, namaProyek: proyek });
      router.push(estimasiPenawaranPath(created.id, base));
    } catch (err) {
      setModalError(err instanceof ApiError ? err.message : 'Gagal membuat penawaran harga.');
      setSaving(false);
    }
  };

  return (
    <div className="list-card animate-in fade-in duration-500">
      <PageTitle
        title="Estimasi penawaran harga"
        actions={canCreate ? (
          <Button type="button" onClick={bukaModal} className="gap-2 px-5">
            <Plus className="w-4 h-4" />
            <span>Tambah Data</span>
          </Button>
        ) : undefined}
      />

      <ListToolbar
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        placeholder="Cari No Order, Client, atau Projek"
        searchLabel="Cari penawaran harga"
      >
        <SelectField
          aria-label="Status"
          className="w-40 h-9"
          value={status}
          onValueChange={(v) => setStatus(v as '' | PenawaranApiStatus)}
          options={[{ value: '', label: 'Semua status' }, ...(Object.keys(STATUS_UI) as PenawaranApiStatus[]).map((k) => ({ value: k, label: STATUS_UI[k] }))]}
        />
      </ListToolbar>

      <div className="overflow-x-auto">
        <DataTable
          className="min-w-200"
          pinLeft={1}
          pinRight={1}
          // Ketiga aksi membuka halaman Estimasi Penawaran Biaya yang sama, jadi klik baris cukup.
          onRowClick={(item) => router.push(estimasiPenawaranPath(item.id, base))}
          columns={[
            { key: 'noOrder', label: 'No Order', width: '140px', className: 'font-medium text-gray-800' },
            { key: 'namaClient', label: 'Nama Client', width: '220px' },
            { key: 'namaProyek', label: 'Nama Projek', width: '240px' },
            { key: 'status', label: 'Status', width: '120px', render: (item) => <StatusBadge tone={STATUS_UI[item.status] === 'Publish' ? 'green' : 'gray'}>{STATUS_UI[item.status]}</StatusBadge> },
            { key: 'action', label: 'Aksi', width: '224px', render: (item) => (
              /* Ketiga tombol membuka halaman Estimasi Penawaran Biaya yang sama */
              <div className="flex items-center gap-2">
                <Link href={estimasiPenawaranPath(item.id, base)} className={`${actionButtonClass} bg-[#F5FF3D] text-black hover:bg-yellow-300`}>Edit</Link>
                <Link href={estimasiPenawaranPath(item.id, base)} className={`${actionButtonClass} bg-[#0000FF] text-white hover:bg-blue-800`}>Detail</Link>
                <Link href={estimasiPenawaranPath(item.id, base)} className={`${actionButtonClass} bg-primary text-white hover:bg-primary/90`}>Rekap</Link>
              </div>
            ) },
          ]}
          rows={data}
          rowKey={(item) => item.id}
          loading={loading}
          empty={error ? <span className="text-red-600">{error}</span> : 'Data tidak ditemukan.'}
        />
      </div>
      <Pagination page={page} pageSize={pageSize} total={result?.total ?? 0} onPageChange={(next) => setPageState({ key: filterKey, page: next })} />

      {/* Pop up Tambah Data */}
      {showModal && (
        <Modal
          title="Tambah Penawaran Harga"
          size="sm"
          onClose={tutupModal}
          footer={
            <>
              <Button
                type="button"
                variant="outline"
                onClick={tutupModal}
                className="px-4"
              >
                Batal
              </Button>
              <Button
                type="submit"
                form="modal-penawaran-form"
                disabled={saving}
                className="px-4"
              >
                {saving ? 'Menyimpan...' : 'Simpan'}
              </Button>
            </>
          }
        >
          <form id="modal-penawaran-form" onSubmit={handleSimpan} noValidate>

            <label htmlFor="modal-nama-client" className={LABEL}>Nama Client</label>
            <input
              id="modal-nama-client"
              type="text"
              autoFocus
              maxLength={191}
              value={namaClient}
              onChange={(e) => {
                setNamaClient(e.target.value);
                if (modalError) setModalError('');
              }}
              placeholder="Masukan nama client"
              className={`${INPUT} mb-4`}
            />

            <label htmlFor="modal-nama-projek" className={LABEL}>Nama Projek</label>
            <input
              id="modal-nama-projek"
              type="text"
              maxLength={191}
              value={namaProjek}
              onChange={(e) => {
                setNamaProjek(e.target.value);
                if (modalError) setModalError('');
              }}
              placeholder="Masukan nama projek"
              aria-invalid={modalError !== ''}
              className={INPUT}
            />
            {modalError && <p className="mt-2 text-xs text-red-600">{modalError}</p>}
          </form>
        </Modal>
      )}
    </div>
  );
}