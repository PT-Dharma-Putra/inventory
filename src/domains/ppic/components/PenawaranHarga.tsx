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
import Modal from '@/shared/components/Modal';
import Pagination from '@/shared/components/Pagination';
import { useApiData } from '@/shared/lib/use-api-data';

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
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
      {/* Header */}
      <div className="flex items-center gap-3 mb-4">
        <h1 className="text-xl font-extrabold text-black tracking-wide uppercase">ESTIMASI PENAWARAN HARGA</h1>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        {/* Pencarian & tambah data */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="relative w-full sm:w-1/2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              maxLength={100}
              placeholder="Cari No Order, Client, atau Projek"
              aria-label="Cari penawaran harga"
              className="w-full pl-3 pr-10 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 bg-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
            />
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-800 pointer-events-none" />
          </div>

          {canCreate && (
            <Button
              type="button"
              onClick={bukaModal}
              className="gap-2 px-5"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Data</span>
            </Button>
          )}
        </div>

        {/* Tabel */}
        <div className="overflow-x-auto">
          <DataTable
            columns={[
              { key: 'noOrder', label: 'No Order', width: '128px' },
              { key: 'namaClient', label: 'Nama Client' },
              { key: 'namaProyek', label: 'Nama Projek' },
              { key: 'status', label: 'Status', width: '224px', align: 'center', render: (item) => <StatusBadge tone={STATUS_UI[item.status] === 'Publish' ? 'green' : 'gray'}>{STATUS_UI[item.status]}</StatusBadge> },
              { key: 'action', label: 'Action', width: '224px', render: (item) => (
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
      </div>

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

            <label htmlFor="modal-nama-client" className="block text-sm font-medium text-gray-800 mb-2">Nama Client</label>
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
              className="w-full px-3 py-2 mb-4 border border-gray-300 rounded-lg text-sm text-gray-800 bg-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            />

            <label htmlFor="modal-nama-projek" className="block text-sm font-medium text-gray-800 mb-2">Nama Projek</label>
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
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 bg-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
            />
            {modalError && <p className="mt-2 text-xs text-red-600">{modalError}</p>}
          </form>
        </Modal>
      )}
    </div>
  );
}