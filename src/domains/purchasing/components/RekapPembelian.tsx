"use client";

import SelectField from '@/shared/components/SelectField';
import React, { useState } from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';
import DataTable from '@/shared/components/DataTable';
import { buttonVariants } from '@/components/ui/button';
import { FilterToggle } from '@/domains/inventory/components/data-barang/DataBarangToolbar';
import TableFooter from '@/shared/components/TableFooter';
import DateFilter from '@/shared/components/DateFilter';
import { toDateRange } from '@/domains/inventory/date';
import Pagination from '@/shared/components/Pagination';
import ListRingkas from '@/shared/components/ListRingkas';
import { useApiData } from '@/shared/lib/use-api-data';
import { usePage } from '@/shared/lib/use-page';
import { fetchPermintaanList, type StatusPermintaan } from '@/domains/ppic/data/pembelian';
import { lihatPermintaanPath } from '@/domains/purchasing/data/pembelian';
import { listPurchaseOrders } from '@/domains/purchasing/api';
import type { PurchaseOrder } from '@/domains/purchasing/types';
import { fetchAllPages } from '@/shared/lib/fetch-all';
import { mapConcurrent } from '@/shared/lib/map-concurrent';
import StatusBadge, { type BadgeTone } from '@/shared/components/StatusBadge';
import type { ApprovalStatus } from '@/domains/ppic/types';
import { formatDate } from '@/shared/lib/format-date';
import PageTitle from '@/shared/components/PageTitle';

const STATUS_TONE: Record<ApprovalStatus, BadgeTone> = {
  pending: 'amber',
  approved: 'green',
  rejected: 'red',
  revision_requested: 'blue',
  cancelled: 'gray',
};

export default function RekapPembelian() {
  return <RekapPembelianReport showKedatangan splitRequestColumns showFilters />;
}

// Label seperti yang tampil di kolom Status.
const STATUS_OPTIONS: StatusPermintaan[] = ['Belum Disetujui', 'Menunggu PPIC', 'Menunggu Purchasing', 'Disetujui', 'Perlu Revisi', 'Ditolak', 'Dibatalkan'];
const KEDATANGAN_OPTIONS = ['Belum dipesan', 'Belum datang semua', 'Sudah datang semua'];
const selectClass = 'h-10 px-3 border border-gray-200 rounded-lg text-sm text-gray-700 bg-white';

// Kedatangan dihitung dari status PO: semua PO aktif harus RECEIVED.
function kedatangan(pos: PurchaseOrder[] | undefined) {
  if (!pos) return { label: '-', tone: 'gray' as BadgeTone };
  const aktif = pos.filter((po) => po.status !== 'CANCELLED');
  if (aktif.length === 0) return { label: 'Belum dipesan', tone: 'gray' as BadgeTone };
  return aktif.every((po) => po.status === 'RECEIVED')
    ? { label: 'Sudah datang semua', tone: 'green' as BadgeTone }
    : { label: 'Belum datang semua', tone: 'amber' as BadgeTone };
}

export function RekapPembelianReport({
  lihatPath = lihatPermintaanPath,
  showKedatangan = false,
  splitRequestColumns = false,
  showFilters = false,
}: {
  lihatPath?: (id: number | string) => string;
  showKedatangan?: boolean;
  splitRequestColumns?: boolean;
  showFilters?: boolean;
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilter, setShowFilter] = useState(false);
  const [day, setDay] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [arrivalFilter, setArrivalFilter] = useState('');
  const range = toDateRange(day, month, year);
  const activeCount = [day, month, year, statusFilter, arrivalFilter].filter(Boolean).length;
  const search = searchQuery.trim();
  const filterKey = JSON.stringify([search, range, statusFilter, arrivalFilter]);
  const [page, setPage] = usePage(filterKey);
  // API tidak bisa menyaring kedatangan, dan status mentahnya beda dengan label tampilan,
  // jadi kedua filter itu memuat semua permintaan lalu disaring di sini.
  // shortcut: semua halaman dimuat; pindahkan ke query API bila datanya sudah ribuan.
  const localFilter = Boolean(statusFilter || arrivalFilter);
  const { data: result, loading, error } = useApiData(
    async () => {
      if (!localFilter) return fetchPermintaanList({ page, search, ...range });
      let rows = await fetchAllPages((p, pageSize) => fetchPermintaanList({ page: p, pageSize, search, ...range }));
      if (statusFilter) rows = rows.filter((item) => item.status === statusFilter);
      if (arrivalFilter) {
        const pos = await fetchAllPages((p, pageSize) => listPurchaseOrders({ page: p, pageSize }));
        rows = rows.filter((item) => kedatangan(pos.filter((po) => po.approvalRequestId === item.id)).label === arrivalFilter);
      }
      return { rows, total: rows.length };
    },
    `${filterKey}|${localFilter ? 'all' : page}`,
    'Gagal memuat rekap pembelian.',
  );
  const total = result?.total ?? 0;
  const filteredData = (localFilter ? result?.rows.slice((page - 1) * 20, page * 20) : result?.rows) ?? [];
  type PermintaanRow = (typeof filteredData)[number];

  const idKey = filteredData.map((item) => item.id).join(',');
  const { data: kedatanganMap } = useApiData(
    async () => {
      if (!showKedatangan || filteredData.length === 0) return new Map<number, PurchaseOrder[]>();
      const entries = await mapConcurrent(filteredData, 4, async (item) => {
        const pos = await fetchAllPages((p, pageSize) => listPurchaseOrders({ page: p, pageSize, approvalRequestId: item.id }));
        return [item.id, pos] as const;
      });
      return new Map(entries);
    },
    showKedatangan ? `${filterKey}|${page}|${idKey}` : 'off',
    'Gagal memuat status kedatangan.',
  );

  return (
    <div className="-m-4 md:-m-6 flex flex-col animate-in fade-in duration-500">
      <PageTitle title="Daftar permintaan pembelian" description="Kelola pengajuan permintaan pembelian barang." />

      <div className="flex flex-col">
        <div className="px-6 py-3 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative max-w-md w-full">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-4 w-4 text-gray-400" />
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              maxLength={100}
              placeholder="Cari"
              aria-label="Cari pembelian"
              className="block w-full pl-10 pr-3 py-1.5 border border-gray-200 rounded-lg leading-5 bg-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary sm:text-sm transition-all h-9"
            />
          </div>
          {showFilters && (
            <div className="flex items-center gap-1 sm:justify-end">
              <FilterToggle open={showFilter} count={activeCount} onToggle={() => setShowFilter((v) => !v)} />
            </div>
          )}
        </div>

        {showFilters && showFilter && (
          <div className="px-6 py-3 border-b border-gray-100 flex flex-wrap items-center gap-2">
            <DateFilter
              className="flex flex-wrap items-center gap-2"
              day={day}
              month={month}
              year={year}
              onDayChange={setDay}
              onMonthChange={setMonth}
              onYearChange={setYear}
              onReset={() => { setDay(''); setMonth(''); setYear(''); setStatusFilter(''); setArrivalFilter(''); }}
            />
            <SelectField aria-label="Filter status" value={statusFilter} onValueChange={setStatusFilter} className={selectClass} options={[{ value: '', label: 'Semua status' }, ...STATUS_OPTIONS.map((o) => ({ value: o, label: o }))]} />
            <SelectField aria-label="Filter kedatangan" value={arrivalFilter} onValueChange={setArrivalFilter} className={selectClass} options={[{ value: '', label: 'Semua kedatangan' }, ...KEDATANGAN_OPTIONS.map((o) => ({ value: o, label: o }))]} />
          </div>
        )}

        {/* Tabel */}
        <div className="overflow-x-auto">
          <DataTable<PermintaanRow>
            className={`table-fixed whitespace-nowrap ${splitRequestColumns ? 'min-w-[80rem]' : showKedatangan ? 'min-w-[60rem]' : 'min-w-[52rem]'}`}
            pinLeft={2}
            pinRight={1}
            rows={error ? [] : filteredData}
            rowKey={(item) => item.id}
            loading={loading}
            empty={error ? <span className="text-red-500">{error}</span> : 'Data tidak ditemukan.'}
            columns={[
              { key: 'no', label: 'No', width: '56px', align: 'center', className: 'text-gray-500 font-medium', render: (item) => `${(page - 1) * 20 + filteredData.indexOf(item) + 1}.` },
              { key: 'tanggal', label: 'Tanggal', width: '130px', className: 'text-gray-900 font-semibold', render: (item) => formatDate(item.tanggal) },
              ...(splitRequestColumns ? [{ key: 'bagian', label: 'Divisi Pengajuan', width: '12%', className: 'whitespace-normal break-words', render: (item: PermintaanRow) => item.bagian.trim() || '-' }] : []),
              { key: 'detail', label: splitRequestColumns ? 'Detail Barang' : 'Permintaan', width: splitRequestColumns ? '24%' : '26%', className: 'whitespace-normal break-words', render: (item) => splitRequestColumns ? <>
                <p className="mb-1 text-xs text-gray-500">{item.barang.length} barang</p>
                <ListRingkas gap="space-y-1" items={item.barang.map((barang) => `${barang.namaBarang || '-'} — ${barang.qty ?? '-'} ${barang.satuan || '-'}`)} />
                {item.catatan && <p className="mt-1 text-xs text-gray-500">{item.catatan}</p>}
              </> : item.permintaan },
              { key: 'status', label: 'Status', width: splitRequestColumns ? '14%' : '26%', render: (item) => <StatusBadge tone={STATUS_TONE[item.statusApi]}>{item.status}</StatusBadge> },
              ...(showKedatangan ? [{ key: 'kedatangan', label: 'Kedatangan', width: splitRequestColumns ? '18%' : '16%', render: (item: PermintaanRow) => {
                const status = kedatangan(kedatanganMap?.get(item.id));
                return <StatusBadge tone={status.tone}>{status.label}</StatusBadge>;
              } }] : []),
              { key: 'aksi', label: 'Aksi', width: '170px', align: 'center', render: (item) => (
                <Link href={lihatPath(item.id)} className={buttonVariants({ size: 'xs' })}>Lihat Permintaan</Link>
              ) },
            ]}
          />
        </div>
        <Pagination page={page} pageSize={20} total={total} onPageChange={setPage} />
        <TableFooter total={total} unit="permintaan" className="px-6 py-2" />
      </div>
    </div>
  );
}
