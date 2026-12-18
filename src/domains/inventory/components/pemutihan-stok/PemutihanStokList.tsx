"use client";

import { useState } from 'react';
import { usePageSize } from '@/shared/lib/use-page-size';
import Link from 'next/link';
import { Eye, Plus } from 'lucide-react';
import DataBarangToolbar, { FilterToggle } from '../data-barang/DataBarangToolbar';
import { LazyLineTable } from '@/shared/components/LineTable';
import { getStockReconciliation, listStockReconciliations } from '@/domains/inventory/api';
import type { StockReconciliationStatus } from '@/domains/inventory/types';
import { useApiData } from '@/shared/lib/use-api-data';
import { useCan } from '@/domains/auth/user-context';
import DateFilter from '@/shared/components/DateFilter';
import ScrollableTable from '@/shared/components/ScrollableTable';
import Pagination from '@/shared/components/Pagination';
import StatusBadge from '@/shared/components/StatusBadge';
import DataTable from '@/shared/components/DataTable';
import SelectField from '@/shared/components/SelectField';
import PageTitle from '@/shared/components/PageTitle';

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const periodeLabel = (month: number, year: number) => `Pemutihan ${BULAN[month - 1]} ${year}`;
const STATUS_LABEL: Record<StockReconciliationStatus, string> = { DRAFT: 'Draft', POSTED: 'Diposting' };

export function PemutihanStokList({ basePath, mode }: { basePath: string; mode: 'ppic' | 'gudang' }) {
  const canCreate = useCan('stock-reconciliation.create');
  const [search, setSearch] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [status, setStatus] = useState<'' | StockReconciliationStatus>('');
  const [showFilter, setShowFilter] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = usePageSize();
  const key = JSON.stringify([search, month, year, status, page]);
  const { data, loading, error } = useApiData(
    () => listStockReconciliations({ page, pageSize, search: search.trim() || undefined, status: status || undefined, month: month ? Number(month) : undefined, year: year ? Number(year) : undefined }),
    key,
    'Gagal memuat data pemutihan stok.',
  );
  const rows = (data?.rows ?? []).filter((row) => mode === 'ppic' || row.status === 'POSTED');
  const total = data?.total ?? 0;
  const actionError = error;

  return (
    <div className="flex flex-col animate-in fade-in duration-500">
      <PageTitle title="Pemutihan stok" description={mode === 'ppic' ? 'Tinjau selisih opname lalu posting pemutihan.' : 'Lihat pemutihan yang sudah diposting.'}
        actions={mode === 'ppic' && canCreate ? (
          <Link href={`${basePath}/transaksi/pemutihan-stok/baru`} className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3 text-sm font-medium text-white hover:bg-primary/90"><Plus className="w-4 h-4" />Buat Pemutihan</Link>
        ) : undefined}
      />

      <div className="list-card">
        <DataBarangToolbar
          searchValue={search}
          onSearchChange={(value) => { setSearch(value); setPage(1); }}
          placeholder="Cari periode pemutihan..."
          filters={mode === 'ppic' ? (
            <SelectField aria-label="Status" className="w-40 h-9" value={status} onValueChange={(v) => { setStatus(v as '' | StockReconciliationStatus); setPage(1); }}
              options={[{ value: '', label: 'Semua status' }, ...(Object.keys(STATUS_LABEL) as StockReconciliationStatus[]).map((k) => ({ value: k, label: STATUS_LABEL[k] }))]} />
          ) : undefined}
          filter={<FilterToggle open={showFilter} count={[month, year].filter(Boolean).length} onToggle={() => setShowFilter((v) => !v)} />}
        />
        {showFilter && <DateFilter day="" month={month} year={year} onDayChange={() => undefined} onMonthChange={(v) => { setMonth(v); setPage(1); }} onYearChange={(v) => { setYear(v); setPage(1); }} onReset={() => { setMonth(''); setYear(''); setPage(1); }} showDay={false} />}
        {actionError && <p role="alert" className="px-4 pt-3 text-sm text-red-600">{actionError}</p>}

        <ScrollableTable ariaLabel="Tabel pemutihan stok" reserve={40}>
          <DataTable
            stickyHeader
            loading={loading}
            empty="Belum ada data pemutihan."
            rows={rows}
            rowKey={(row) => row.id}
            pinLeft={1}
            pinRight={1}
            expand={{
              canExpand: (row) => (row.lineCount ?? 1) > 0,
              label: (row) => periodeLabel(row.month, row.year),
              render: (row) => <LazyLineTable
                cacheKey={`pemutihan|${row.id}`}
                load={async () => (await getStockReconciliation(row.id)).lines}
                columns={[
                  { label: 'Kode', render: (l) => <span className="font-mono text-xs text-gray-500">{l.itemCode ?? '-'}</span> },
                  { label: 'Barang', render: (l) => l.itemName },
                  { label: 'Sistem', align: 'right', render: (l) => l.systemQty ?? '-' },
                  { label: 'Fisik', align: 'right', render: (l) => l.physicalQty ?? '-' },
                  { label: 'Selisih', align: 'right', render: (l) => l.difference ?? '-' },
                ]}
              />,
            }}
            columns={[
              { key: 'periode', label: 'Periode', width: '240px', render: (row) => <Link href={`${basePath}/transaksi/pemutihan-stok/${row.id}`} className="font-semibold text-primary hover:underline">{periodeLabel(row.month, row.year)}</Link> },
              { key: 'status', label: 'Status', render: (row) => <StatusBadge tone={row.status === 'POSTED' ? 'green' : 'amber'}>{STATUS_LABEL[row.status]}</StatusBadge> },
              { key: 'lineCount', label: 'Jumlah Barang', align: 'right', render: (row) => row.lineCount ?? '-' },
              { key: 'aksi', label: 'Aksi', align: 'center', width: '112px', render: (row) => <Link href={`${basePath}/transaksi/pemutihan-stok/${row.id}`} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary-tint text-primary font-bold rounded-lg text-xs hover:bg-primary/10"><Eye className="h-3.5 w-3.5" />Detail</Link> },
            ]}
          />
        </ScrollableTable>
        <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />
      </div>
    </div>
  );
}
