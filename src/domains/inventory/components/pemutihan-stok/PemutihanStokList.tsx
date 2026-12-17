"use client";

import { useState } from 'react';
import Link from 'next/link';
import { Eye, Filter, Plus, Search } from 'lucide-react';
import { listStockReconciliations } from '@/domains/inventory/api';
import type { StockReconciliationStatus } from '@/domains/inventory/types';
import { useApiData } from '@/shared/lib/use-api-data';
import { useCan } from '@/domains/auth/user-context';
import DateFilter from '@/shared/components/DateFilter';
import ScrollableTable from '@/shared/components/ScrollableTable';
import TableFooter from '@/shared/components/TableFooter';
import StatusBadge from '@/shared/components/StatusBadge';
import DataTable from '@/shared/components/DataTable';

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const periodeLabel = (month: number, year: number) => `Pemutihan ${BULAN[month - 1]} ${year}`;
const STATUS_LABEL: Record<StockReconciliationStatus, string> = { DRAFT: 'Draft', POSTED: 'Diposting' };

export function PemutihanStokList({ basePath, mode }: { basePath: string; mode: 'ppic' | 'gudang' }) {
  const canCreate = useCan('stock-reconciliation.create');
  const [search, setSearch] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [showFilter, setShowFilter] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const key = JSON.stringify([search, month, year, page]);
  const { data, loading, error } = useApiData(
    () => listStockReconciliations({ page, pageSize, search: search.trim() || undefined, month: month ? Number(month) : undefined, year: year ? Number(year) : undefined }),
    key,
    'Gagal memuat data pemutihan stok.',
  );
  const rows = (data?.rows ?? []).filter((row) => mode === 'ppic' || row.status === 'POSTED');
  const total = data?.total ?? 0;
  const actionError = error;

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
      <div className="flex flex-col justify-start mb-8 gap-2">
        <h1 className="text-xl font-bold tracking-tight text-gray-900 mb-1 uppercase">PEMUTIHAN STOK</h1>
        <p className="text-gray-500 text-sm">{mode === 'ppic' ? 'Tinjau selisih opname lalu posting pemutihan.' : 'Lihat pemutihan yang sudah diposting.'}</p>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-5 border-b border-gray-100 bg-gray-50/50 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="relative w-full max-w-xs">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none"><Search className="h-4 w-4 text-gray-400" /></div>
            <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} maxLength={100} placeholder="Cari periode pemutihan..."
              className="block w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-xl bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20" />
          </div>
          <div className="flex gap-2">
            {mode === 'ppic' && canCreate && <Link href={`${basePath}/transaksi/pemutihan-stok/baru`} className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-white font-semibold rounded-xl hover:bg-primary/90 text-sm"><Plus className="w-4 h-4" />Buat Pemutihan</Link>}
            <button type="button" onClick={() => setShowFilter((v) => !v)} className={`inline-flex items-center gap-2 px-3 py-2 border rounded-lg text-sm font-medium ${showFilter || month || year ? 'bg-primary-tint border-primary/30 text-primary' : 'bg-white border-gray-200 text-gray-600'}`}><Filter className="w-4 h-4" />Filter</button>
          </div>
        </div>
        {showFilter && <DateFilter day="" month={month} year={year} onDayChange={() => undefined} onMonthChange={(v) => { setMonth(v); setPage(1); }} onYearChange={(v) => { setYear(v); setPage(1); }} onReset={() => { setMonth(''); setYear(''); setPage(1); }} showDay={false} />}
        {actionError && <p role="alert" className="px-6 pt-3 text-sm text-red-600">{actionError}</p>}

        <ScrollableTable ariaLabel="Tabel pemutihan stok">
          <DataTable
            stickyHeader
            loading={loading}
            empty="Belum ada data pemutihan."
            rows={rows}
            rowKey={(row) => row.id}
            columns={[
              { key: 'no', label: 'No', render: (_row) => rows.indexOf(_row) + 1 },
              { key: 'periode', label: 'Periode', render: (row) => <span className="font-bold text-gray-900">{periodeLabel(row.month, row.year)}</span> },
              { key: 'status', label: 'Status', render: (row) => <StatusBadge tone={row.status === 'POSTED' ? 'green' : 'amber'}>{STATUS_LABEL[row.status]}</StatusBadge> },
              { key: 'lineCount', label: 'Jumlah Barang', align: 'right', render: (row) => row.lineCount ?? '-' },
              { key: 'aksi', label: 'Aksi', align: 'center', render: (row) => <Link href={`${basePath}/transaksi/pemutihan-stok/${row.id}`} className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-blue-50 text-blue-600 font-bold rounded-lg text-xs hover:bg-blue-100"><Eye className="h-3.5 w-3.5" />Detail</Link> },
            ]}
          />
        </ScrollableTable>
        <TableFooter total={total} unit="pemutihan" />
      </div>
    </div>
  );
}
