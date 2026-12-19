"use client";

import Link from 'next/link';
import { formatAngka } from '@/domains/ppic/data/dokubah';
import type { PermintaanPembelian } from '@/domains/ppic/data/pembelian';
import { useCan } from '@/domains/auth/user-context';
import { usePoPermintaan } from '../use-po-permintaan';
import { detailPoPath } from '../data/pembelian';
import DataTable from '@/shared/components/DataTable';
import StatusBadge from '@/shared/components/StatusBadge';
import { PO_STATUS_LABEL, STATUS_TONE } from './POBarang';
import { formatDate } from '@/shared/lib/format-date';

const PROGRES_LABEL: Record<string, string> = {
  NOT_PURCHASED: 'Belum dipesan',
  PARTIALLY_PURCHASED: 'Sebagian dipesan',
  PURCHASED: 'Sudah dipesan semua',
};

// Daftar PO milik satu permintaan pembelian, tampil di detail permintaan Purchasing.
export default function DaftarPoPermintaan({ permintaan }: { permintaan: PermintaanPembelian }) {
  const canView = useCan('purchase-order.view');
  const canCreate = useCan('purchase-order.create');
  return canView || canCreate ? <Isi permintaan={permintaan} /> : null;
}

function Isi({ permintaan }: { permintaan: PermintaanPembelian }) {
  const canView = useCan('purchase-order.view');
  const { pos, loading, error } = usePoPermintaan(permintaan.id);
  const progres = permintaan.purchaseStatus;

  return (
    <>
      <hr className="border-t border-gray-400 my-6" />
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h2 className="text-base font-bold text-gray-900">Purchase Order</h2>
        {progres && (
          <StatusBadge tone={progres === 'PURCHASED' ? 'green' : progres === 'PARTIALLY_PURCHASED' ? 'amber' : 'gray'}>
            {PROGRES_LABEL[progres]}
          </StatusBadge>
        )}
      </div>

      {error ? (
        <p role="alert" className="text-sm text-red-600">{error}</p>
      ) : loading ? (
        <p className="text-sm text-gray-500">Memuat daftar PO...</p>
      ) : pos.length === 0 ? (
        <p className="text-sm text-gray-400 italic">Belum ada PO untuk permintaan ini.</p>
      ) : (
        <div className="overflow-x-auto border-t border-l border-gray-300 rounded-sm max-w-4xl">
          <DataTable
            rows={pos}
            rowKey={(po) => po.id}
            columns={[
              { key: 'nomorPo', label: 'Nomor PO', className: 'font-medium text-gray-800', render: (po) => canView ? <Link href={detailPoPath(po.id)} className="text-primary hover:underline">{po.nomorPo}</Link> : po.nomorPo },
              { key: 'tanggal', label: 'Tanggal', render: (po) => formatDate(po.tanggalPo?.slice(0, 10) ?? '') },
              { key: 'supplier', label: 'Supplier', grow: true, render: (po) => po.supplierName },
              { key: 'grandTotal', label: 'Grand Total', align: 'right', render: (po) => `Rp. ${formatAngka(po.grandTotal)}` },
              { key: 'status', label: 'Status', render: (po) => <StatusBadge tone={STATUS_TONE[po.status] ?? 'gray'}>{PO_STATUS_LABEL[po.status] ?? po.status}</StatusBadge> },
            ]}
          />
        </div>
      )}
    </>
  );
}
