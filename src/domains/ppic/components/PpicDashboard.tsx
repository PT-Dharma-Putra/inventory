'use client';

import StatusBadge, { type BadgeTone } from '@/shared/components/StatusBadge';
import DataTable from '@/shared/components/DataTable';
import React from 'react';
import { useRouter } from 'next/navigation';
import StatCard from '@/shared/components/StatCard';
import { useApiData } from '@/shared/lib/use-api-data';
import { useCan } from '@/domains/auth/user-context';
import { countPurchaseRequests } from '@/shared/lib/dashboard-loaders';
import { listApprovals } from '@/domains/ppic/api';
import { STATUS_LABEL } from '@/domains/ppic/data/pembelian';
import type { ApprovalStatus } from '@/domains/ppic/types';
import { formatDate } from '@/shared/lib/format-date';
import QueueCard from '@/shared/components/QueueCard';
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
    <QueueCard title="Permintaan pembelian terbaru" href={PEMBELIAN} loading={loading} error={error} hasRows={rows.length > 0} empty="Belum ada permintaan pembelian.">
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
    </QueueCard>
  );
}

// Dokubah, SPK internal, dan Penawaran harga tidak ada di sini: menunya disembunyikan (lihat nav.ts).
export default function PPICDashboard() {
  const canPembelian = useCan('purchase-request.create');

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
      <PageTitle title="Dashboard PPIC" description="Pantau permintaan pembelian dan stock opname." />

      {canPembelian && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-(--section-gap) mb-(--section-gap)">
          <Count label="Permintaan pembelian perlu revisi" href={`${PEMBELIAN}?status=revision_requested`} hint="Perlu tindakan PPIC"
            fetcher={approvals('revision_requested')} />
          <Count label="Permintaan pembelian menunggu purchasing" href={`${PEMBELIAN}?status=pending`}
            fetcher={approvals('pending')} />
        </div>
      )}

      {canPembelian && <PermintaanTerbaru />}
    </div>
  );
}
