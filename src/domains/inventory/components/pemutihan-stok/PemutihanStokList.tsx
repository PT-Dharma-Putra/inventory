"use client";

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { listStockReconciliations } from '@/domains/inventory/api';
import type { StockReconciliationRow, StockReconciliationStatus } from '@/domains/inventory/types';
import { useApiData } from '@/shared/lib/use-api-data';
import { usePageSize } from '@/shared/lib/use-page-size';
import { useClampPage, usePage } from '@/shared/lib/use-page';
import { formatDate } from '@/shared/lib/format-date';
import DataTable from '@/shared/components/DataTable';
import { useSort } from '@/shared/components/SortableTh';
import { useDebouncedValue } from '@/shared/lib/use-debounced-value';
import DateFilter from '@/shared/components/DateFilter';
import ListToolbar from '@/shared/components/ListToolbar';
import Pagination from '@/shared/components/Pagination';
import PageTitle from '@/shared/components/PageTitle';
import ScrollableTable from '@/shared/components/ScrollableTable';
import SelectField from '@/shared/components/SelectField';
import StatusBadge from '@/shared/components/StatusBadge';

const STATUS_LABEL: Record<StockReconciliationStatus, string> = { DRAFT: 'Draft (lama)', POSTED: 'Sudah diputihkan' };
export const pemutihanDate = (row: Pick<StockReconciliationRow, 'postedAt' | 'createdAt'>) => formatDate(row.postedAt ?? row.createdAt);

// Pemutihan dibuat otomatis saat PPIC menyetujui opname, jadi daftar ini hanya untuk dilihat. Gudang hanya menerima yang sudah diputihkan dari BE.
export function PemutihanStokList({ basePath, mode }: { basePath: string; mode: 'ppic' | 'gudang' }) {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [status, setStatus] = useState<'' | StockReconciliationStatus>('');
  const pageSize = usePageSize();
  const query = useDebouncedValue(search.trim()) || undefined;
  const { sort, toggle, params: sortParams } = useSort();
  const key = JSON.stringify([query, month, year, status, sortParams]);
  const [page, setPage] = usePage(key);
  const { data, loading, error } = useApiData(
    () => listStockReconciliations({ page, pageSize, ...sortParams, search: query, status: status || undefined, month: month ? Number(month) : undefined, year: year ? Number(year) : undefined }),
    `${key}|${page}`,
    'Gagal memuat data pemutihan stok.',
  );
  const rows = data?.rows ?? [];
  const total = data?.total ?? 0;
  useClampPage(page, total, pageSize, setPage);
  const detail = (row: StockReconciliationRow) => `${basePath}/transaksi/pemutihan-stok/${row.id}`;

  return (
    <div className="flex flex-col">
      <PageTitle title="Pemutihan stok" />
      <div className="list-card">
        <ListToolbar searchValue={search} onSearchChange={setSearch} placeholder="Cari catatan, kode, atau nama barang" searchLabel="Cari pemutihan">
          <DateFilter className="flex items-center gap-2" day="" month={month} year={year} onDayChange={() => undefined} onMonthChange={setMonth} onYearChange={setYear} onReset={() => { setMonth(''); setYear(''); }} showDay={false} />
          {mode === 'ppic' && <SelectField aria-label="Status" prefix="Status" className="h-9 w-auto min-w-28 bg-white" value={status} onValueChange={(v) => setStatus(v as '' | StockReconciliationStatus)} options={[{ value: '', label: 'Semua' }, ...(Object.keys(STATUS_LABEL) as StockReconciliationStatus[]).map((k) => ({ value: k, label: STATUS_LABEL[k] }))]} />}
        </ListToolbar>
        <ScrollableTable ariaLabel="Tabel pemutihan stok" reserve={40}>
          <DataTable
            cards
            stickyHeader
            loading={loading}
            empty={error || 'Belum ada pemutihan.'}
            sort={sort}
            onSort={toggle}
            rows={rows}
            rowKey={(row) => row.id}
            onRowClick={(row) => router.push(detail(row))}
            columns={[
              { key: 'opname', label: 'Opname', render: (row) => <Link href={`${basePath}/transaksi/stock-opname/${row.opnameId}`} className="text-primary hover:underline">Opname #{row.opnameId}</Link> },
              { key: 'tanggal', label: 'Tanggal', sortKey: 'postedAt', width: '130px', render: (row) => <Link href={detail(row)} className="font-semibold text-primary hover:underline">{pemutihanDate(row)}</Link> },
              { key: 'lineCount', label: 'Jumlah barang', align: 'right', render: (row) => row.lineCount ?? '-' },
              { key: 'status', label: 'Status', sortKey: 'status', render: (row) => <StatusBadge tone={row.status === 'POSTED' ? 'green' : 'amber'}>{STATUS_LABEL[row.status]}</StatusBadge> },
              { key: 'oleh', label: 'Disetujui oleh', sortKey: 'postedByName', render: (row) => row.postedByName ?? '-' },
            ]}
          />
        </ScrollableTable>
        <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />
      </div>
    </div>
  );
}
