"use client";

import React, { useState } from 'react';
import Pagination from '@/shared/components/Pagination';
import { usePageSize } from '@/shared/lib/use-page-size';
import { useClientPage } from '@/shared/lib/use-page';
import { useParams, useSearchParams } from 'next/navigation';
import { Download, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { getSupplierPrices } from '@/domains/purchasing/api';
import DataTable from '@/shared/components/DataTable';
import StatusBadge from '@/shared/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { useApiData } from '@/shared/lib/use-api-data';
import PageTitle from '@/shared/components/PageTitle';
import ListToolbar from '@/shared/components/ListToolbar';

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
  const pageSize = usePageSize();
  const { page, setPage, pageRows } = useClientPage(rows, keyword, pageSize);
  return (
    <div className="list-card animate-in fade-in duration-500">
      <div className="px-4 pt-4">
        <div className="flex items-center gap-3">
          <Link href={backPath} aria-label="Kembali ke Data Supplier" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        <PageTitle title="Detail data barang" description={`Daftar barang untuk supplier ${data?.supplierName ?? 'terkait'}.`} />
        </div>
      </div>

      <div className="w-full flex flex-col">
        <ListToolbar
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          placeholder="Cari kode atau nama barang..."
          searchLabel="Cari kode atau nama barang"
          actions={
            <Button type="button" variant="outline" className="h-9">
              <Download className="h-3.5 w-3.5" />
              Download PDF
            </Button>
          }
        />

        {error && <div className="mx-4 mt-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg">{error}</div>}

        <div className="overflow-x-auto custom-scrollbar">
          <DataTable
            className="min-w-176 table-fixed text-xs whitespace-nowrap"
            pinLeft={3}
            rows={error ? [] : pageRows}
            rowKey={(item) => item.itemId}
            loading={loading}
            empty={error ? null : "Belum ada barang untuk supplier ini."}
            columns={[
              { key: 'no', label: 'No', width: '56px', align: 'center', className: 'text-gray-500 font-medium', render: (item) => `${(page - 1) * pageSize + pageRows.indexOf(item) + 1}.` },
              { key: 'kode', label: 'Kode Barang', width: '140px', className: 'text-gray-500 font-mono text-xs whitespace-normal wrap-break-word', render: (item) => item.kode ?? '-' },
              { key: 'nama', label: 'Nama Barang', width: '260px', className: 'font-medium text-gray-800 whitespace-normal wrap-break-word', render: (item) => item.nama },
              { key: 'pajak', label: 'Pajak Vendor', width: '12%', align: 'center', className: 'whitespace-normal', render: () => <StatusBadge tone="gray">{data?.pajak === 'PKP' ? 'PKP' : 'Non PKP'}</StatusBadge> },
              { key: 'satuan', label: 'Satuan', width: '10%', align: 'center', className: 'text-gray-500', render: (item) => item.satuan },
              { key: 'kategori', label: 'Kategori', width: '14%', align: 'center', render: (item) => <span className="px-2 py-1 bg-primary-tint text-primary rounded text-xs font-bold">{item.kategori}</span> },
            ]}
          />
        </div>

        <Pagination page={page} pageSize={pageSize} total={rows.length} onPageChange={setPage} />
      </div>


    </div>
  );
}
