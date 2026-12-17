"use client";

import { useState } from 'react';
import { useCan } from '@/domains/auth/user-context';
import { useApiData } from '@/shared/lib/use-api-data';
import { useClampPage, usePage } from '@/shared/lib/use-page';
import { useDebouncedValue } from '@/shared/lib/use-debounced-value';
import Pagination from '@/shared/components/Pagination';
import { listItems } from '../api';
import type { Location } from '../types';
import { TABLE, TD_COMPACT, TD_EMPTY, TH, THEAD } from '@/shared/components/table-styles';
import { cn } from '@/lib/utils';

type Props = { location: Location };

export default function BarangLokasi({ location }: Props) {
  const canView = useCan('item.view');
  return canView ? <InformasiBarang location={location} /> : <span className="text-xs text-gray-500">Tidak memiliki izin melihat barang.</span>;
}

function InformasiBarang({ location }: Props) {
  const { data, loading, error, reload } = useApiData(
    () => listItems({ locationId: location.id, page: 1, pageSize: 3, sortBy: 'name', sortDir: 'asc' }),
    `barang-lokasi-ringkasan|${location.id}`,
    'Gagal memuat informasi barang.',
  );
  if (loading) return <span className="text-xs text-gray-500">Memuat barang...</span>;
  if (error) return (
    <p role="alert" className="truncate text-xs text-red-600">{error} <button type="button" onClick={reload} className="underline" aria-label={`Coba lagi informasi barang ${location.code}`}>Coba lagi</button></p>
  );
  if (!data?.total) return <span className="text-gray-400">–</span>;
  const names = data.rows.map((item) => item.name).join(', ') + (data.total > data.rows.length ? `, dan ${data.total - data.rows.length} lainnya` : '');
  return (
    <p className="flex min-w-0 items-baseline gap-2 whitespace-nowrap">
      <span className="shrink-0 font-medium text-gray-700">{`${data.total} jenis barang`}</span>
      <span title={names} className="min-w-0 truncate text-xs text-gray-500">{names}</span>
    </p>
  );
}

export function DaftarBarangLokasi({ location }: Props) {
  const canView = useCan('item.view');
  return canView ? <DaftarBarang location={location} /> : <p className="text-xs text-gray-500">Tidak memiliki izin melihat barang.</p>;
}

function DaftarBarang({ location }: Props) {
  const [search, setSearch] = useState('');
  const query = useDebouncedValue(search, 300);
  const [page, setPage] = usePage(query);
  const pageSize = 20;
  const { data, loading, error, reload } = useApiData(
    () => listItems({ locationId: location.id, search: query.trim() || undefined, page, pageSize, sortBy: 'name', sortDir: 'asc' }),
    `barang-lokasi-detail|${location.id}|${query}|${page}`,
    'Gagal memuat barang di lokasi ini.',
  );
  useClampPage(page, data?.total ?? 0, pageSize, setPage);
  return (
    <div>
      <p className="mb-4 text-sm text-gray-600">Rak {location.rackName}, nomor {location.rackNumber}. Daftar barang yang ditempatkan pada lokasi ini, termasuk barang dengan stok nol.</p>
      <input type="search" aria-label="Cari barang di lokasi" placeholder="Cari kode atau nama barang..." value={search} maxLength={100} onChange={(event) => setSearch(event.target.value)} className="mb-4 w-full max-w-sm rounded-lg border border-gray-200 px-3 py-2 text-sm" />
      {error && <p role="alert" className="mb-4 text-sm text-red-600">{error} <button type="button" onClick={reload} className="underline">Coba lagi</button></p>}
      <div className="overflow-x-auto">
        <table className={TABLE}>
          <thead className={THEAD}><tr>
            {['No', 'Kode Barang', 'Nama Barang', 'Kategori', 'Stok', 'Satuan'].map((label) => <th key={label} scope="col" className={cn(TH, 'px-3')}>{label}</th>)}
          </tr></thead>
          <tbody>
            {loading && <tr><td colSpan={6} className={TD_EMPTY}>Memuat barang...</td></tr>}
            {!loading && !error && data?.rows.map((item, index) => (
              <tr key={item.id}>
                <td className={cn(TD_COMPACT)}>{(page - 1) * pageSize + index + 1}</td>
                <td className={cn(TD_COMPACT, 'whitespace-nowrap')}>{item.code || '-'}</td>
                <td className={cn(TD_COMPACT, 'min-w-48')}><p className="font-medium text-gray-900">{item.name}</p>{item.detail && <p className="mt-1 text-xs text-gray-500">{item.detail}</p>}</td>
                <td className={cn(TD_COMPACT)}>{item.category || '-'}</td>
                <td className={cn(TD_COMPACT, 'text-right')}>{item.stock.toLocaleString('id-ID')}</td>
                <td className={cn(TD_COMPACT)}>{item.unit}</td>
              </tr>
            ))}
            {!loading && !error && data?.rows.length === 0 && <tr><td colSpan={6} className={TD_EMPTY}>{query.trim() ? 'Barang tidak ditemukan untuk pencarian ini.' : 'Belum ada barang di lokasi ini.'}</td></tr>}
          </tbody>
        </table>
      </div>
      <Pagination page={page} pageSize={pageSize} total={loading || error ? 0 : data?.total ?? 0} onPageChange={setPage} />
    </div>
  );
}
