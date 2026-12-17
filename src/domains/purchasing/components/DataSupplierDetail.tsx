"use client";

import React, { useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { Search, Download, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { getSupplierPrices } from '@/domains/purchasing/api';
import DataTable from '@/shared/components/DataTable';
import StatusBadge from '@/shared/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { useApiData } from '@/shared/lib/use-api-data';
import PageTitle from '@/shared/components/PageTitle';

const tahunSekarang = new Date().getFullYear();

export default function DetailDataBarang() {
  const { id } = useParams<{ id: string }>();
  const [searchQuery, setSearchQuery] = useState('');

  const searchParams = useSearchParams();
  const fromParam = searchParams.get('from');
  const backPath = fromParam === 'purchasing' ? '/dashboard/purchasing/master/data-supplier' : '/dashboard/superadmin/master/data-supplier';

  const { data, loading, error } = useApiData(() => getSupplierPrices(id, tahunSekarang), `${id}|${tahunSekarang}`, 'Gagal memuat barang supplier.');

  const keyword = searchQuery.trim().toLowerCase();
  const rows = (data?.rows ?? []).filter((r) => !keyword || r.nama.toLowerCase().includes(keyword) || (r.kode ?? '').toLowerCase().includes(keyword));
  return (
    <div className="-m-4 md:-m-6 flex flex-col animate-in fade-in duration-500">
      <div className="px-6 pt-4">
        <div className="flex items-center gap-3">
          <Link href={backPath} aria-label="Kembali ke Data Supplier" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        <PageTitle title="Detail data barang" description={`Daftar barang untuk supplier ${data?.supplierName ?? 'terkait'}.`} />
        </div>
      </div>

      <div className="w-full flex flex-col">
        <div className="px-6 py-3 border-b border-gray-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4 w-full lg:w-auto">
            <div className="relative w-full max-w-xs">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-4 w-4 text-gray-400" />
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                maxLength={100}
                className="block w-full pl-10 pr-3 py-1.5 h-9 border border-gray-200 rounded-lg leading-5 bg-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary sm:text-sm transition-all"
                placeholder="Cari kode atau nama barang..."
              />
            </div>
          </div>
          <Button type="button" variant="outline" className="shrink-0 self-end lg:self-auto">
            <Download className="h-3.5 w-3.5" />
            Download PDF
          </Button>
        </div>


        {error && <div className="mx-6 mt-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg">{error}</div>}

        <div className="overflow-x-auto custom-scrollbar">
          <DataTable
            className="min-w-176 table-fixed text-xs whitespace-nowrap"
            pinLeft={3}
            rows={error ? [] : rows}
            rowKey={(item) => item.itemId}
            loading={loading}
            empty={error ? null : "Belum ada barang untuk supplier ini."}
            columns={[
              { key: 'no', label: 'No', width: '56px', align: 'center', className: 'text-gray-500 font-medium', render: (item) => `${rows.indexOf(item) + 1}.` },
              { key: 'kode', label: 'Kode Barang', width: '140px', className: 'text-gray-500 font-mono text-xs whitespace-normal wrap-break-word', render: (item) => item.kode ?? '-' },
              { key: 'nama', label: 'Nama Barang', width: '260px', className: 'font-bold text-gray-900 whitespace-normal wrap-break-word', render: (item) => item.nama },
              { key: 'pajak', label: 'Pajak Vendor', width: '12%', align: 'center', className: 'whitespace-normal', render: () => <StatusBadge tone="gray">{data?.pajak === 'PKP' ? 'PKP' : 'Non PKP'}</StatusBadge> },
              { key: 'satuan', label: 'Satuan', width: '10%', align: 'center', className: 'text-gray-500', render: (item) => item.satuan },
              { key: 'kategori', label: 'Kategori', width: '14%', align: 'center', render: (item) => <span className="px-2 py-1 bg-primary-tint text-primary rounded text-xs font-bold">{item.kategori}</span> },
            ]}
          />
        </div>

        <div className="px-6 py-2 border-t border-gray-100 text-sm text-gray-500">
          {data ? `${rows.length} barang` : ''}
        </div>
      </div>


    </div>
  );
}
