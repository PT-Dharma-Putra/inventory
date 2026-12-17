"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import { Filter, Search } from 'lucide-react';
import DataTable from '@/shared/components/DataTable';
import { Button, buttonVariants } from '@/components/ui/button';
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
const selectClass = 'px-3 py-2 border border-gray-200 rounded-lg text-sm text-gray-700 bg-white';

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
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-xl font-bold tracking-tight text-gray-900 mb-1 uppercase">DAFTAR PERMINTAAN PEMBELIAN</h1>
        <p className="text-gray-500 text-sm">Kelola pengajuan permintaan pembelian barang.</p>
      </div>

      <div className="w-full bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        {/* Pencarian */}
        <div className="relative w-full max-w-md mb-6">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            maxLength={100}
            placeholder="Cari"
            aria-label="Cari pembelian"
            className="w-full pl-3 pr-10 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 bg-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
          />
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-800 pointer-events-none" />
        </div>

        {showFilters && (
          <div className="mb-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowFilter((v) => !v)}
              aria-expanded={showFilter}
              className={showFilter || activeCount > 0 ? 'border-primary bg-primary-tint text-primary' : undefined}
            >
              <Filter className="w-4 h-4" />
              <span>Filter{activeCount > 0 ? ` (${activeCount})` : ''}</span>
            </Button>
            {showFilter && <>
              <DateFilter
                day={day}
                month={month}
                year={year}
                onDayChange={setDay}
                onMonthChange={setMonth}
                onYearChange={setYear}
                onReset={() => { setDay(''); setMonth(''); setYear(''); setStatusFilter(''); setArrivalFilter(''); }}
              />
              <div className="mt-3 flex flex-wrap gap-3">
                <select aria-label="Filter status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={selectClass}>
                  <option value="">Semua status</option>
                  {STATUS_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
                <select aria-label="Filter kedatangan" value={arrivalFilter} onChange={(e) => setArrivalFilter(e.target.value)} className={selectClass}>
                  <option value="">Semua kedatangan</option>
                  {KEDATANGAN_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
            </>}
          </div>
        )}

        {/* Tabel */}
        <div className="overflow-x-auto">
          <DataTable<PermintaanRow>
            className={`table-fixed whitespace-nowrap ${splitRequestColumns ? 'min-w-[80rem]' : showKedatangan ? 'min-w-[60rem]' : 'min-w-[52rem]'}`}
            rows={error ? [] : filteredData}
            rowKey={(item) => item.id}
            loading={loading}
            empty={error ? <span className="text-red-500">{error}</span> : 'Data tidak ditemukan.'}
            columns={[
              { key: 'no', label: 'No', width: '4rem', align: 'center', className: 'text-gray-500 font-medium', render: (item) => `${(page - 1) * 20 + filteredData.indexOf(item) + 1}.` },
              { key: 'tanggal', label: 'Tanggal', width: splitRequestColumns ? '12%' : '20%', className: 'text-gray-500 font-bold', render: (item) => formatDate(item.tanggal) },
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
              { key: 'aksi', label: 'Aksi', render: (item) => (
                <Link href={lihatPath(item.id)} className={buttonVariants({ size: 'xs' })}>Lihat Permintaan</Link>
              ) },
            ]}
          />
        </div>
        <Pagination page={page} pageSize={20} total={total} onPageChange={setPage} />
      </div>
    </div>
  );
}
