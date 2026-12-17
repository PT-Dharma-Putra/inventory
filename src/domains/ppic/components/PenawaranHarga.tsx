"use client";

import StatusBadge from '@/shared/components/StatusBadge';
import DataTable from '@/shared/components/DataTable';
import { Button } from '@/components/ui/button';
import React, { useState } from 'react';
import { useCan } from '@/domains/auth/user-context';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Search, Plus } from 'lucide-react';
import { createPenawaran, listPenawaran } from '@/domains/ppic/api';
import { estimasiPenawaranPath, penawaranBasePath, STATUS_UI } from '@/domains/ppic/data/penawaran-harga';
import { ApiError } from '@/shared/lib/api-client';
import { INPUT, LABEL } from '@/shared/components/form-styles';
import Modal from '@/shared/components/Modal';
import Pagination from '@/shared/components/Pagination';
import { useApiData } from '@/shared/lib/use-api-data';
import PageTitle from '@/shared/components/PageTitle';

const actionButtonClass = 'w-14 py-1 text-sm font-medium text-center rounded-md transition-colors';

export default function PenawaranHargaPPIC() {
  const canCreate = useCan('penawaran-harga.create');
  const router = useRouter();
  const base = penawaranBasePath(usePathname());
  const [searchQuery, setSearchQuery] = useState('');
  const filterKey = searchQuery.trim();
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const page = pageState.key === filterKey ? pageState.page : 1;
  const { data: result, loading, error } = useApiData(
    () => listPenawaran({ search: filterKey || undefined, page, pageSize: 20 }),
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
    <div className="-m-4 md:-m-6 flex flex-col animate-in fade-in duration-500">
      <PageTitle title="Estimasi penawaran harga" />

      <div className="px-6 py-3 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            maxLength={100}
            placeholder="Cari No Order, Client, atau Projek"
            aria-label="Cari penawaran harga"
            className="block w-full pl-10 pr-3 py-1.5 border border-gray-200 rounded-lg leading-5 bg-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary sm:text-sm transition-all h-9"
          />
        </div>

        {canCreate && (
          <Button type="button" onClick={bukaModal} className="gap-2 px-5">
            <Plus className="w-4 h-4" />
            <span>Tambah Data</span>
          </Button>
        )}
      </div>

      <div className="overflow-x-auto">
        <DataTable
          className="min-w-200"
          pinLeft={2}
          pinRight={1}
          // Ketiga aksi membuka halaman Estimasi Penawaran Biaya yang sama, jadi klik baris cukup.
          onRowClick={(item) => router.push(estimasiPenawaranPath(item.id, base))}
          columns={[
            { key: 'no', label: 'No', width: '56px', render: (item) => (page - 1) * 20 + data.indexOf(item) + 1 },
            { key: 'noOrder', label: 'No Order', width: '140px', className: 'font-semibold text-gray-900' },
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
      <Pagination page={page} pageSize={20} total={result?.total ?? 0} onPageChange={(next) => setPageState({ key: filterKey, page: next })} />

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
                className="px-6"
              >
                Batal
              </Button>
              <Button
                type="submit"
                form="modal-penawaran-form"
                disabled={saving}
                className="px-6"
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