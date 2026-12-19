"use client";

import { useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';
import { getStockReconciliation, postStockReconciliation } from '@/domains/inventory/api';
import type { StockReconciliationLine } from '@/domains/inventory/types';
import { diffTone, fmtDiff, fmtJam, fmtQty } from '../stock-opname-common';
import { ApiError } from '@/shared/lib/api-client';
import { formatDateTime } from '@/shared/lib/format-date';
import { randomId } from '@/shared/lib/random-id';
import { useApiData } from '@/shared/lib/use-api-data';
import { useCan } from '@/domains/auth/user-context';
import { confirmAction } from '@/shared/components/ConfirmHost';
import DataTable from '@/shared/components/DataTable';
import { DetailCard } from '@/shared/components/DetailFields';
import ScrollableTable from '@/shared/components/ScrollableTable';
import StatusBadge from '@/shared/components/StatusBadge';
import PageTitle from '@/shared/components/PageTitle';
import { FORM_ERROR } from '@/shared/components/form-styles';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { pemutihanDate } from './PemutihanStokList';

export default function PemutihanStokDetail() {
  const { id } = useParams<{ id: string }>();
  const pathname = usePathname();
  const base = pathname.startsWith('/dashboard/gudang') ? '/dashboard/gudang' : '/dashboard/ppic';
  const listPath = `${base}/transaksi/pemutihan-stok`;
  const canPost = useCan('stock-reconciliation.post');
  const seesSystem = useCan('stock-reconciliation.create'); // Gudang: BE mengosongkan stok sistem, selisih, dan stok sebelum/sesudah
  const { data: detail, loading, error, reload } = useApiData(() => getStockReconciliation(id), `stock-reconciliation:${id}`, 'Gagal memuat pemutihan stok.');
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState('');
  const key = useRef('');

  const back = { href: listPath, label: 'Kembali ke Pemutihan stok' };
  if (!detail) return (
    <>
      <PageTitle title="Pemutihan stok" back={back} />
      {loading ? <p role="status" className="text-sm text-gray-500">Memuat pemutihan stok...</p> : <p role="alert" className="text-sm text-red-600">{error || 'Pemutihan tidak ditemukan.'}</p>}
    </>
  );

  // Hanya untuk dokumen lama yang masih DRAFT; dokumen baru langsung diputihkan saat opname disetujui.
  const post = async () => {
    if (posting || !(await confirmAction({ title: 'Setujui pemutihan ini?', description: 'Stok sistem dikoreksi sebesar selisih. Tindakan ini tidak bisa dibatalkan.', confirmLabel: 'Setujui' }))) return;
    key.current ||= randomId();
    setPosting(true);
    setPostError('');
    try {
      await postStockReconciliation(detail.id, key.current);
      reload();
    } catch (err) {
      setPostError(err instanceof ApiError ? err.message : 'Gagal menyetujui pemutihan.');
    } finally {
      setPosting(false);
    }
  };

  const columns = [
    { key: 'barang', label: 'Barang', render: (l: StockReconciliationLine) => <span className="whitespace-normal"><span className="block font-medium text-gray-900">{l.itemName}</span><span className="font-mono text-xs text-gray-500">{l.itemCode ?? '-'}</span></span> },
    ...(seesSystem ? [{ key: 'sistem', label: 'Stok sistem saat dihitung', align: 'right' as const, render: (l: StockReconciliationLine) => fmtQty(l.reviewedSystemQty) }] : []),
    { key: 'fisik', label: 'Fisik', align: 'right' as const, render: (l: StockReconciliationLine) => `${fmtQty(l.physicalQty)} ${l.unit}` },
    ...(seesSystem ? [
      { key: 'selisih', label: 'Selisih', align: 'right' as const, render: (l: StockReconciliationLine) => <span className={cn('font-semibold', diffTone(l.difference))}>{fmtDiff(l.difference)}</span> },
      { key: 'sebelum', label: 'Stok sebelum', align: 'right' as const, render: (l: StockReconciliationLine) => fmtQty(l.stockBefore) },
      { key: 'sesudah', label: 'Stok sesudah', align: 'right' as const, render: (l: StockReconciliationLine) => fmtQty(l.stockAfter) },
    ] : []),
    { key: 'oleh', label: 'Dihitung oleh', render: (l: StockReconciliationLine) => l.countedByName ? `${l.countedByName}, ${fmtJam(l.countedAt)}` : '-' },
    { key: 'catatan', label: 'Catatan', clamp: true, render: (l: StockReconciliationLine) => l.note ?? '-' },
  ];

  return (
    <div className="pb-10">
      <PageTitle title={`Pemutihan ${pemutihanDate(detail)}`} back={back} badge={<StatusBadge tone={detail.status === 'POSTED' ? 'green' : 'amber'}>{detail.status === 'POSTED' ? 'Sudah diputihkan' : 'Draft (lama)'}</StatusBadge>} actions={detail.status === 'DRAFT' && canPost ? <Button type="button" disabled={posting} onClick={() => void post()}>{posting ? 'Memproses...' : 'Setujui'}</Button> : undefined} />
        {postError && <p role="alert" className={FORM_ERROR}>{postError}</p>}
        <DetailCard items={[
          ['Opname', <Link key="o" href={`${base}/transaksi/stock-opname/${detail.opnameId}`} className="text-primary hover:underline">Opname #{detail.opnameId}</Link>],
          ['Disetujui oleh', detail.postedByName],
          ['Waktu disetujui', detail.postedAt ? formatDateTime(detail.postedAt) : '-'],
          ['Dibuat', formatDateTime(detail.createdAt)],
          ['Catatan', detail.notes],
        ]} />
      <div className="list-card">
        <ScrollableTable ariaLabel="Tabel detail pemutihan stok" reserve={40}>
          <DataTable cards stickyHeader rows={detail.lines} rowKey={(l) => l.itemId} columns={columns} empty="Tidak ada barang pada pemutihan ini." />
        </ScrollableTable>
      </div>
    </div>
  );
}
