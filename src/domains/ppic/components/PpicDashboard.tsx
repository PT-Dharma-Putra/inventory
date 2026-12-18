'use client';

import StatusBadge, { type BadgeTone } from '@/shared/components/StatusBadge';
import DataTable from '@/shared/components/DataTable';
import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import StatCard from '@/shared/components/StatCard';
import { useApiData } from '@/shared/lib/use-api-data';
import { useCan } from '@/domains/auth/user-context';
import { countPurchaseRequests } from '@/shared/lib/dashboard-loaders';
import { listApprovals, listDokubah, listPenawaran, listSpkInternal } from '@/domains/ppic/api';
import { STATUS_LABEL } from '@/domains/ppic/data/pembelian';
import type { ApprovalStatus } from '@/domains/ppic/types';
import { formatDate } from '@/shared/lib/format-date';
import PageTitle from '@/shared/components/PageTitle';

const STATUS_TONE: Record<ApprovalStatus, BadgeTone> = { pending: 'amber', approved: 'green', rejected: 'red', revision_requested: 'amber', cancelled: 'gray' };

const PEMBELIAN = '/dashboard/ppic/transaksi/permintaan-pembelian';

function Count({ label, fetcher, href, hint }: Omit<React.ComponentProps<typeof StatCard>, 'value' | 'error'> & { fetcher: () => Promise<{ total: number }> }) {
  const { data, error } = useApiData(fetcher, label);
  return <StatCard label={label} href={href} hint={hint} value={data?.total} error={error} />;
}

const approvals = (status: ApprovalStatus) => () => countPurchaseRequests(status).then((total) => ({ total }));

function PermintaanTerbaru() {
  const router = useRouter();
  const { data, loading, error } = useApiData(() => listApprovals({ type: 'purchase-request', pageSize: 5 }), 'terbaru');
  const rows = data?.rows ?? [];
  return (
    <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
      <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
        <h2 className="text-base font-semibold text-gray-900">Permintaan pembelian terbaru</h2>
        <Link href={PEMBELIAN} className="text-sm text-primary hover:underline">Semua permintaan</Link>
      </div>
      {error ? (
        <p role="alert" className="p-4 text-sm text-red-600">{error}</p>
      ) : loading ? (
        <p className="p-4 text-sm text-gray-500">Memuat...</p>
      ) : rows.length === 0 ? (
        <p className="p-4 text-sm text-gray-500">Belum ada permintaan pembelian.</p>
      ) : (
        <div className="overflow-x-auto">
          <DataTable
            onRowClick={(r) => router.push(`${PEMBELIAN}?detail=${r.id}`)}
            columns={[
              { key: 'tanggal', label: 'Tanggal', render: (r) => formatDate(r.payload?.tanggalPengajuan ?? r.createdAt) },
              { key: 'ringkasan', label: 'Ringkasan', grow: true, render: (r) => `${r.payload?.bagian ?? '-'} - ${r.payload?.items?.length ?? 0} barang` },
              { key: 'status', label: 'Status', render: (r) => <StatusBadge tone={STATUS_TONE[r.status]}>{STATUS_LABEL[r.status]}</StatusBadge> },
            ]}
            rows={rows}
            rowKey={(r) => r.id}
          />
        </div>
      )}
    </div>
  );
}

export default function PPICDashboard() {
  const canDokubah = useCan('dokubah.view');
  const canSpk = useCan('spk-internal.view');
  const canPembelian = useCan('purchase-request.create');
  const canSph = useCan('penawaran-harga.view');

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
      <PageTitle title="Dashboard PPIC" description="Pantau dokumen perubahan, SPK internal, permintaan pembelian, dan penawaran harga." />

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-(--section-gap) mb-(--section-gap)">
        {canDokubah && (
          <Count label="Dokubah menunggu persetujuan" href="/dashboard/ppic/transaksi/dokubah"
            fetcher={() => listDokubah({ status: 'PENDING', pageSize: 1 })} />
        )}
        {canSpk && (
          <Count label="SPK internal" href="/dashboard/ppic/transaksi/spk-mutasi-internal"
            fetcher={() => listSpkInternal({ pageSize: 1 })} />
        )}
        {canPembelian && (
          <>
            <Count label="Permintaan pembelian perlu revisi" href={`${PEMBELIAN}?status=revision_requested`} hint="Perlu tindakan PPIC"
              fetcher={approvals('revision_requested')} />
            <Count label="Permintaan pembelian menunggu purchasing" href={`${PEMBELIAN}?status=pending`}
              fetcher={approvals('pending')} />
          </>
        )}
        {canSph && (
          <Count label="Penawaran harga draft" href="/dashboard/ppic/master/penawaran-harga"
            fetcher={() => listPenawaran({ status: 'DRAFT', pageSize: 1 })} />
        )}
      </div>

      {canPembelian && <PermintaanTerbaru />}
    </div>
  );
}
