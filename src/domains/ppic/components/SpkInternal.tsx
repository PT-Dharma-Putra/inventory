"use client";

import DataTable from '@/shared/components/DataTable';
import { usePageSize } from '@/shared/lib/use-page-size';
import React, { useState } from 'react';
import { useCan } from '@/domains/auth/user-context';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ExportExcellButton } from '@/shared/components/Tombol';
import { exportToExcel } from '@/shared/lib/export-excel';
import { fetchAllPagesResult } from '@/shared/lib/fetch-all';
import { Plus } from 'lucide-react';
import { alokasiBarangPath, buat_spk_internal_path, type StatusBarang } from '@/domains/ppic/data/spk-internal';
import { listSpkInternal } from '@/domains/ppic/api';
import Pagination from '@/shared/components/Pagination';
import { useApiData } from '@/shared/lib/use-api-data';
import SelectField from '@/shared/components/SelectField';
import PageTitle from '@/shared/components/PageTitle';
import ListToolbar from '@/shared/components/ListToolbar';
import { useSort } from '@/shared/components/SortableTh';
import { useDebouncedValue } from '@/shared/lib/use-debounced-value';

const actionButtonClass = 'px-3 py-1 text-xs font-semibold rounded-lg border transition-colors';
const orangeButtonClass = 'flex items-center justify-center gap-2 px-5 h-9 bg-primary text-white font-semibold rounded-lg hover:bg-primary/90 transition-all text-sm disabled:opacity-50 disabled:cursor-not-allowed';

const statusButtonClass: Record<StatusBarang, string> = {
  LOCKED: 'border-red-300 text-red-700 bg-red-50 hover:bg-red-100',
  BUFFER: 'border-green-300 text-green-700 bg-green-50 hover:bg-green-100',
};

export default function SpkInternalMutasiStokPPIC() {
  const pageSize = usePageSize();
  const canCreate = useCan('spk-internal.create');
  const canAllocate = useCan('spk-internal.allocate');
  const router = useRouter();
  const [exporting, setExporting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'' | StatusBarang>('');

  const filters = { search: useDebouncedValue(searchQuery.trim()) || undefined, status: filterStatus || undefined };
  const { sort, toggle, params: sortParams } = useSort();
  const filterKey = JSON.stringify([filters, sortParams]);
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const page = pageState.key === filterKey ? pageState.page : 1;
  const { data: result, loading, error } = useApiData(
    () => listSpkInternal({ ...filters, ...sortParams, page, pageSize }),
    `${filterKey}|${page}`,
    'Gagal memuat SPK Internal.',
  );
  const rows = result?.rows ?? [];
  const total = result?.total ?? 0;
  const summary = result?.summary ?? { totalBuffer: 0, stockUnallocated: 0, dialokasikan: 0 };

  // Ekspor mengambil semua baris yang lolos filter, bukan hanya halaman ini.
  const handleExport = async () => {
    setExporting(true);
    try {
      toast.info(`Menyiapkan ${total.toLocaleString('id-ID')} baris…`);
      const all = (await fetchAllPagesResult((p, size) => listSpkInternal({ ...filters, ...sortParams, page: p, pageSize: size }))).rows;
      await exportToExcel({
        filename: 'SPK_Internal.xlsx',
        sheetName: 'SPK Internal',
        headers: ['No. SPK Internal', 'SKU', 'Nama Barang', 'Periode Pembuatan', 'Total Stock', 'Total Stock Bisa Pakai', 'Status'],
        rows: all.map((r) => [r.noSpk, r.sku, r.namaBarang, r.periode, r.totalStock, r.totalBisaPakai, r.status]),
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengekspor SPK internal.');
    } finally {
      setExporting(false);
    }
  };

  const SUMMARY: [string, string][] = [
    ['Total Item Buffer Stock', `${summary.totalBuffer} pcs`],
    ['Stock Unallocated', `${summary.stockUnallocated} pcs (Siap Pakai)`],
    ['Dialokasikan ke SPK Klien', `${summary.dialokasikan} pcs (Locked)`],
  ];

  return (
    <div className="list-card">
      <PageTitle
        title="SPK internal & mutasi stok"
        actions={canCreate ? (
          <Link href={buat_spk_internal_path} className={orangeButtonClass}>
            <Plus className="w-4 h-4" />
            <span>Buat</span>
          </Link>
        ) : undefined}
      />

      {/* Ringkasan stok */}
      <dl className="grid grid-cols-1 md:grid-cols-3 gap-px bg-gray-100 border-b border-gray-100">
        {SUMMARY.map(([label, value]) => (
          <div key={label} className="bg-white px-4 py-3">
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
        actions={<ExportExcellButton onClick={() => void handleExport()} disabled={exporting || loading || rows.length === 0} />}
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
          pinLeft={1}
          pinRight={1}
          sort={sort}
          onSort={toggle}
          onRowClick={canAllocate ? (item) => router.push(alokasiBarangPath(item.id)) : undefined}
          columns={[
            { key: 'noSpk', label: 'No. SPK Internal', sortKey: 'noSpk', width: '230px', className: 'font-medium text-gray-800' },
            { key: 'barang', label: 'SKU & Nama Barang', sortKey: 'sku', width: '260px', render: (item) => `${item.sku} - ${item.namaBarang}` },
            { key: 'periode', label: 'Periode Pembuatan', sortKey: 'tanggalTerbit', width: '160px' },
            { key: 'totalStock', label: 'Total Stock', sortKey: 'totalQty', width: '120px', render: (item) => `${item.totalStock} pcs` },
            { key: 'totalBisaPakai', label: 'Total Stock Bisa Pakai', sortKey: 'totalBisaPakai', width: '180px', render: (item) => `${item.totalBisaPakai} pcs` },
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
      <Pagination page={page} pageSize={pageSize} total={total} onPageChange={(next) => setPageState({ key: filterKey, page: next })} />
    </div>
  );
}
