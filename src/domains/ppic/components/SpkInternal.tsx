"use client";

import DataTable from '@/shared/components/DataTable';
import React, { useState } from 'react';
import { useCan } from '@/domains/auth/user-context';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { alokasiBarangPath, buat_spk_internal_path, type StatusBarang } from '@/domains/ppic/data/spk-internal';
import { listSpkInternal } from '@/domains/ppic/api';
import Pagination from '@/shared/components/Pagination';
import { useApiData } from '@/shared/lib/use-api-data';
import SelectField from '@/shared/components/SelectField';
import PageTitle from '@/shared/components/PageTitle';
import ListToolbar from '@/shared/components/ListToolbar';

const actionButtonClass = 'px-3 py-1 text-xs font-semibold rounded-lg border transition-colors';
const orangeButtonClass = 'flex items-center justify-center gap-2 px-5 h-9 bg-primary text-white font-semibold rounded-lg hover:bg-primary/90 transition-all text-sm disabled:opacity-50 disabled:cursor-not-allowed';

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

  const SUMMARY: [string, string][] = [
    ['Total Item Buffer Stock', `${summary.totalBuffer} pcs`],
    ['Stock Unallocated', `${summary.stockUnallocated} pcs (Siap Pakai)`],
    ['Dialokasikan ke SPK Klien', `${summary.dialokasikan} pcs (Locked)`],
  ];

  return (
    <div className="-m-4 md:-m-6 flex flex-col animate-in fade-in duration-500">
      <PageTitle
        title="SPK internal & mutasi stok"
        actions={canCreate ? (
          <Link href={buat_spk_internal_path} className={orangeButtonClass}>
            <Plus className="w-4 h-4" />
            <span>Buat SPK Internal</span>
          </Link>
        ) : undefined}
      />

      {/* Ringkasan stok */}
      <dl className="grid grid-cols-1 md:grid-cols-3 gap-px bg-gray-100 border-b border-gray-100">
        {SUMMARY.map(([label, value]) => (
          <div key={label} className="bg-white px-6 py-3">
            <dt className="text-sm text-gray-500">{label}</dt>
            <dd className="text-base font-bold text-gray-900">{value}</dd>
          </div>
        ))}
      </dl>

      <ListToolbar
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        placeholder="Cari kode barang"
        searchLabel="Cari kode barang"
      >
        <SelectField
          aria-label="Status"
          className="w-44 h-9"
          value={filterStatus}
          onValueChange={(v) => setFilterStatus(v as '' | StatusBarang)}
          options={[{ value: '', label: 'Status Barang' }, { value: 'BUFFER', label: 'BUFFER' }, { value: 'LOCKED', label: 'LOCKED' }]}
        />
      </ListToolbar>

      <div className="overflow-x-auto">
        <DataTable
          className="min-w-240"
          pinLeft={2}
          pinRight={1}
          columns={[
            { key: 'no', label: 'No', width: '56px', render: (item) => (page - 1) * 20 + rows.indexOf(item) + 1 },
            { key: 'noSpk', label: 'No. SPK Internal', width: '180px', className: 'font-semibold text-gray-900' },
            { key: 'barang', label: 'SKU & Nama Barang', width: '260px', render: (item) => `${item.sku} - ${item.namaBarang}` },
            { key: 'periode', label: 'Periode Pembuatan', width: '160px' },
            { key: 'totalStock', label: 'Total Stock', width: '120px', render: (item) => `${item.totalStock} pcs` },
            { key: 'totalBisaPakai', label: 'Total Stock Bisa Pakai', width: '180px', render: (item) => `${item.totalBisaPakai} pcs` },
            { key: 'status', label: 'Status', width: '110px', render: (item) => (
              <span className={`${actionButtonClass} ${statusButtonClass[item.status]}`}>{item.status}</span>
            ) },
            { key: 'action', label: 'Aksi', width: '100px', align: 'center', render: (item) => canAllocate ? (
              <Link
                href={alokasiBarangPath(item.id)}
                className={`${actionButtonClass} border-primary bg-primary text-white hover:bg-primary/90`}
              >
                DETAIL
              </Link>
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
  );
}
