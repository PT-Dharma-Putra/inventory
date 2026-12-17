"use client";

import DataTable from '@/shared/components/DataTable';
import React, { useState } from 'react';
import { useCan } from '@/domains/auth/user-context';
import Link from 'next/link';
import { Search, ChevronDown, Plus } from 'lucide-react';
import { alokasiBarangPath, buat_spk_internal_path, type StatusBarang } from '@/domains/ppic/data/spk-internal';
import { listSpkInternal } from '@/domains/ppic/api';
import Pagination from '@/shared/components/Pagination';
import { useApiData } from '@/shared/lib/use-api-data';

const cardClass = 'bg-white rounded-sm border border-gray-100 shadow-md p-6 min-h-32';
const actionButtonClass = 'px-3 py-1 text-xs font-semibold rounded-lg border transition-colors';
const orangeButtonClass = 'flex items-center justify-center gap-2 px-5 py-2.5 bg-primary text-white font-semibold rounded-xl hover:bg-primary/90 shadow-sm shadow-orange-500/20 transition-all text-sm disabled:opacity-50 disabled:cursor-not-allowed';

const statusButtonClass: Record<StatusBarang, string> = {
  LOCKED: 'border-red-300 text-red-700 bg-red-50 hover:bg-red-100',
  BUFFER: 'border-green-300 text-green-700 bg-green-50 hover:bg-green-100',
};

export default function SpkInternalMutasiStokPPIC() {
  const canCreate = useCan('spk-internal.create');
  const canAllocate = useCan('spk-internal.allocate');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'' | StatusBarang>('');

  const filters = { search: searchQuery || undefined, status: filterStatus || undefined };
  const filterKey = JSON.stringify(filters);
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const page = pageState.key === filterKey ? pageState.page : 1;
  const { data: result, loading, error } = useApiData(
    () => listSpkInternal({ ...filters, page, pageSize: 20 }),
    `${filterKey}|${page}`,
    'Gagal memuat SPK Internal.',
  );
  const rows = result?.rows ?? [];
  const total = result?.total ?? 0;
  const summary = result?.summary ?? { totalBuffer: 0, stockUnallocated: 0, dialokasikan: 0 };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <h1 className="text-xl font-extrabold text-black tracking-wide uppercase">SPK INTERNAL & MUTASI STOK</h1>
      </div>

      {/* Kontainer */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        {/* Ringkasan stok */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
          <div className={cardClass}>
            <h2 className="text-lg font-bold text-gray-900 mb-3">Total Item Buffer Stock</h2>
            <p className="text-base font-bold text-gray-900">{summary.totalBuffer} pcs</p>
          </div>
          <div className={cardClass}>
            <h2 className="text-lg font-bold text-gray-900 mb-3">Stock Unallocated</h2>
            <p className="text-base font-bold text-gray-900">{summary.stockUnallocated} pcs (Siap Pakai)</p>
          </div>
          <div className={cardClass}>
            <h2 className="text-lg font-bold text-gray-900 mb-3">Dialokasikan ke SPK Klien</h2>
            <p className="text-base font-bold text-gray-900">{summary.dialokasikan} pcs (Locked)</p>
          </div>
        </div>

        {/* Pencarian & filter */}
        <h2 className="text-base font-bold text-gray-900 mb-3">Cari Kode Barang</h2>
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div className="flex flex-wrap items-center gap-8 flex-1">
            <div className="relative w-full max-w-md">
              <input
                type="text"
                placeholder="Cari"
                aria-label="Cari kode barang"
                value={searchQuery}
                maxLength={100}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-3 pr-10 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
              />
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-800" />
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="status-barang" className="text-sm font-medium text-gray-800">Status :</label>
              <div className="relative w-56">
                <select
                  id="status-barang"
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value as '' | StatusBarang)}
                  className="w-full appearance-none pl-3 pr-9 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 bg-white cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
                >
                  <option value="">Status Barang</option>
                  <option value="BUFFER">BUFFER</option>
                  <option value="LOCKED">LOCKED</option>
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 pointer-events-none" />
              </div>
            </div>
          </div>

          {canCreate && (
            <Link href={buat_spk_internal_path} className={orangeButtonClass}>
              <Plus className="w-4 h-4" />
              <span>Buat SPK Internal</span>
            </Link>
          )}
        </div>

        {/* Tabel barang */}
        <h2 className="text-base font-bold text-gray-900 mb-4">Tabel Barang</h2>
        <div className="overflow-x-auto">
          <DataTable
            columns={[
              { key: 'no', label: 'No.', width: '56px', render: (item) => rows.indexOf(item) + 1 },
              { key: 'noSpk', label: 'No. SPK Internal', className: 'font-semibold text-gray-900' },
              { key: 'barang', label: 'SKU & Nama Barang', render: (item) => `${item.sku} - ${item.namaBarang}` },
              { key: 'periode', label: 'Periode Pembuatan' },
              { key: 'totalStock', label: 'Total Stock', render: (item) => `${item.totalStock} pcs` },
              { key: 'totalBisaPakai', label: 'Total Stock Bisa Pakai', render: (item) => `${item.totalBisaPakai} pcs` },
              { key: 'status', label: 'Status', render: (item) => (
                <button type="button" className={`${actionButtonClass} ${statusButtonClass[item.status]}`}>
                  {item.status}
                </button>
              ) },
              { key: 'action', label: 'Action', render: (item) => canAllocate ? (
                <div className="flex items-center gap-2">
                  <Link
                    href={alokasiBarangPath(item.id)}
                    className={`${actionButtonClass} border-primary bg-primary text-white hover:bg-primary/90`}
                  >
                    DETAIL
                  </Link>
                </div>
              ) : null },
            ]}
            rows={rows}
            rowKey={(item) => item.id}
            loading={loading}
            empty={error || 'Data tidak ditemukan.'}
          />
        </div>
        <Pagination page={page} pageSize={20} total={total} onPageChange={(next) => setPageState({ key: filterKey, page: next })} />
      </div>
    </div>
  );
}