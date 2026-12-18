"use client";

import SelectField from '@/shared/components/SelectField';
import { useUrlFilter } from '@/shared/hooks/useUrlFilter';
import FilterChip from '@/shared/components/FilterChip';
import { usePageSize } from '@/shared/lib/use-page-size';
import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { useSort } from '@/shared/components/SortableTh';
import { ExportExcellButton } from '@/shared/components/Tombol';
import { exportToExcel } from '@/shared/lib/export-excel';
import DataTable from '@/shared/components/DataTable';
import { buttonVariants } from '@/components/ui/button';
import { FilterToggle } from '@/domains/inventory/components/data-barang/DataBarangToolbar';
import DateFilter from '@/shared/components/DateFilter';
import { toDateRange } from '@/domains/inventory/date';
import Pagination from '@/shared/components/Pagination';
import { LineTable } from '@/shared/components/LineTable';
import ListRingkas from '@/shared/components/ListRingkas';
import { useApiData } from '@/shared/lib/use-api-data';
import { usePage } from '@/shared/lib/use-page';
import { fetchPermintaanList, STATUS_LABEL, type StatusPermintaan } from '@/domains/ppic/data/pembelian';
import { lihatPermintaanPath } from '@/domains/purchasing/data/pembelian';
import { listPurchaseOrders } from '@/domains/purchasing/api';
import type { PurchaseOrder } from '@/domains/purchasing/types';
import { fetchAllPages } from '@/shared/lib/fetch-all';
import { mapConcurrent } from '@/shared/lib/map-concurrent';
import StatusBadge, { type BadgeTone } from '@/shared/components/StatusBadge';
import type { ApprovalStatus } from '@/domains/ppic/types';
import { formatDate } from '@/shared/lib/format-date';
import ListToolbar from '@/shared/components/ListToolbar';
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
  const pageSize = usePageSize();
  const router = useRouter();
  const { sort, toggle, params: sortParams } = useSort();
  const [exporting, setExporting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilter, setShowFilter] = useState(false);
  const [day, setDay] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  // ?status=<ApprovalStatus> dari kartu dashboard; disaring di server.
  const [apiStatus, setApiStatus] = useUrlFilter<ApprovalStatus>('status', Object.keys(STATUS_TONE));
  const [arrivalFilter, setArrivalFilter] = useState('');
  const range = toDateRange(day, month, year);
  const activeCount = [day, month, year, statusFilter, arrivalFilter].filter(Boolean).length;
  const search = searchQuery.trim();
  const filterKey = JSON.stringify([search, range, statusFilter, arrivalFilter, apiStatus, sortParams]);
  const [page, setPage] = usePage(filterKey);
  // API tidak bisa menyaring kedatangan, dan status mentahnya beda dengan label tampilan,
  // jadi kedua filter itu memuat semua permintaan lalu disaring di sini.
  // shortcut: semua halaman dimuat; pindahkan ke query API bila datanya sudah ribuan.
  const localFilter = Boolean(statusFilter || arrivalFilter);
  const loadAll = async () => {
    let rows = await fetchAllPages((p, pageSize) => fetchPermintaanList({ page: p, pageSize, search, status: apiStatus || undefined, ...sortParams, ...range }));
    if (statusFilter) rows = rows.filter((item) => item.status === statusFilter);
    if (arrivalFilter) {
      const pos = await fetchAllPages((p, pageSize) => listPurchaseOrders({ page: p, pageSize }));
      rows = rows.filter((item) => kedatangan(pos.filter((po) => po.approvalRequestId === item.id)).label === arrivalFilter);
    }
    return rows;
  };
  const { data: result, loading, error } = useApiData(
    async () => {
      if (!localFilter) return fetchPermintaanList({ page, pageSize, search, status: apiStatus || undefined, ...sortParams, ...range });
      const rows = await loadAll();
      return { rows, total: rows.length };
    },
    `${filterKey}|${localFilter ? 'all' : page}`,
    'Gagal memuat rekap pembelian.',
  );
  const total = result?.total ?? 0;
  const filteredData = (localFilter ? result?.rows.slice((page - 1) * pageSize, page * pageSize) : result?.rows) ?? [];
  type PermintaanRow = (typeof filteredData)[number];

  // Ekspor mengambil semua baris yang lolos filter, bukan hanya halaman ini.
  const handleExport = async () => {
    setExporting(true);
    try {
      toast.info(`Menyiapkan ${total.toLocaleString('id-ID')} baris…`);
      const all = localFilter ? await loadAll() : await fetchAllPages((p, size) => fetchPermintaanList({ page: p, pageSize: size, search, status: apiStatus || undefined, ...sortParams, ...range }));
      await exportToExcel({
        filename: 'Rekap_Pembelian.xlsx',
        sheetName: 'Rekap Pembelian',
        headers: ['Tanggal', 'Divisi Pengajuan', 'Permintaan', 'Status', 'Catatan'],
        rows: all.map((r) => [formatDate(r.tanggal), r.bagian.trim() || '-', r.barang.map((b) => `${b.namaBarang || '-'} (${b.qty ?? '-'} ${b.satuan || ''})`.trim()).join('; '), r.status, r.catatan ?? '']),
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengekspor rekap pembelian.');
    } finally {
      setExporting(false);
    }
  };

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
    <div className="flex flex-col animate-in fade-in duration-500">
      <PageTitle title="Daftar permintaan pembelian" description="Kelola pengajuan permintaan pembelian barang." />

      <div className="list-card">
        <ListToolbar
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          searchLabel="Cari pembelian"
          actions={<>
            <ExportExcellButton onClick={() => void handleExport()} disabled={exporting || loading || filteredData.length === 0} />
            {showFilters && <FilterToggle open={showFilter} count={activeCount} onToggle={() => setShowFilter((v) => !v)} />}
          </>}
        >
          {apiStatus && <FilterChip label={`Status: ${STATUS_LABEL[apiStatus]}`} onClear={() => setApiStatus('')} />}
        </ListToolbar>

        {showFilters && showFilter && (
          <ListToolbar>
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
          </ListToolbar>
        )}

        {/* Tabel */}
        <div className="overflow-x-auto">
          <DataTable<PermintaanRow>
            className={`table-fixed whitespace-nowrap ${splitRequestColumns ? 'min-w-[80rem]' : showKedatangan ? 'min-w-[60rem]' : 'min-w-[52rem]'}`}
            pinLeft={1}
            pinRight={1}
            sort={sort}
            onSort={toggle}
            onRowClick={(item) => router.push(lihatPath(item.id))}
            // Tampilan ringkas (PPIC): barang dibuka di bawah baris. Tampilan terpisah sudah memuat daftar barang di kolomnya.
            expand={splitRequestColumns ? undefined : {
              canExpand: (item) => item.barang.length > 0,
              label: (item) => String(item.id),
              render: (item) => <LineTable lines={item.barang} columns={[
                { label: 'Barang', render: (b) => b.namaBarang || '-' },
                { label: 'Jumlah', align: 'right', render: (b) => `${b.qty ?? '-'} ${b.satuan || ''}`.trim() },
              ]} />,
            }}
            rows={error ? [] : filteredData}
            rowKey={(item) => item.id}
            loading={loading}
            empty={error ? <span className="text-red-500">{error}</span> : 'Data tidak ditemukan.'}
            columns={[
              { key: 'tanggal', label: 'Tanggal', sortKey: 'date', width: '130px', className: 'font-medium text-gray-800', render: (item) => formatDate(item.tanggal) },
              ...(splitRequestColumns ? [{ key: 'bagian', label: 'Divisi Pengajuan', width: '12%', className: 'whitespace-normal break-words', render: (item: PermintaanRow) => item.bagian.trim() || '-' }] : []),
              { key: 'detail', label: splitRequestColumns ? 'Detail Barang' : 'Permintaan', width: splitRequestColumns ? '24%' : '26%', className: 'whitespace-normal break-words', render: (item) => splitRequestColumns ? <>
                <p className="mb-1 text-xs text-gray-500">{item.barang.length} barang</p>
                <ListRingkas gap="space-y-1" items={item.barang.map((barang) => `${barang.namaBarang || '-'} — ${barang.qty ?? '-'} ${barang.satuan || '-'}`)} />
                {item.catatan && <p className="mt-1 text-xs text-gray-500">{item.catatan}</p>}
              </> : item.permintaan },
              { key: 'status', label: 'Status', sortKey: 'status', width: splitRequestColumns ? '14%' : '26%', render: (item) => <StatusBadge tone={STATUS_TONE[item.statusApi]}>{item.status}</StatusBadge> },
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
        <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />
      </div>
    </div>
  );
}
