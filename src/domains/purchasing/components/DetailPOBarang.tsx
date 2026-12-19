"use client";

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCan } from '@/domains/auth/user-context';
import { formatAngka, formatRupiah } from '@/domains/ppic/data/dokubah';
import { getPurchaseOrder } from '@/domains/purchasing/api';
import { editPoPath, lihatPermintaanPoPath, PEMESAN, picPemesanText, po_barang_path, purchaseOrderSpk } from '@/domains/purchasing/data/pembelian';
import { useCompanyProfile } from '@/domains/purchasing/use-company-profile';
import StatusBadge, { type BadgeTone } from '@/shared/components/StatusBadge';
import type { PurchaseOrderStatus } from '@/domains/purchasing/types';
import { useApiData } from '@/shared/lib/use-api-data';
import { formatDate } from '@/shared/lib/format-date';
import { DetailCard } from '@/shared/components/DetailFields';
import { THEAD } from '@/shared/components/table-styles';
import { buttonVariants } from '@/components/ui/button';
import PageTitle from '@/shared/components/PageTitle';

const cellClass = 'px-4 py-2.5 border-b border-gray-100';
const infoLabelClass = `${cellClass} w-40 text-xs text-gray-500 align-top`;
const infoValueClass = `${cellClass} text-sm text-gray-900 whitespace-normal`;
const sectionTitleClass = 'mb-2 text-sm font-semibold text-gray-900';

const STATUS_TONE: Record<PurchaseOrderStatus, BadgeTone> = {
  DRAFT: 'amber',
  ISSUED: 'blue',
  PARTIALLY_RECEIVED: 'amber',
  RECEIVED: 'green',
  CANCELLED: 'red',
};

export default function DetailPOBarang() {
  const { id } = useParams<{ id: string }>();
  const canView = useCan('purchase-order.view');
  const canUpdate = useCan('purchase-order.update');
  const canReview = useCan('purchase-request.approve');
  const { data: profile } = useCompanyProfile();
  const { data: po, loading, error } = useApiData(
    () => canView ? getPurchaseOrder(id) : Promise.resolve(null),
    `purchase-order-detail|${id}|${canView}`,
    'Gagal memuat detail PO.',
  );

  return (
    <div className="pb-10">
      <PageTitle title="Detail PO barang" back={{ href: po_barang_path, label: 'Kembali ke PO Barang' }} actions={canView && canUpdate && po?.status === 'DRAFT' ? <Link href={editPoPath(po.id)} className={buttonVariants({ variant: 'outline' })}>Edit Draft PO</Link> : undefined} />
      {!canView ? (
        <p role="alert" className="py-10 text-center text-sm text-gray-500">Anda tidak memiliki izin untuk melihat PO Barang.</p>
      ) : loading ? (
        <p role="status" className="py-10 text-center text-sm text-gray-500">Memuat detail PO...</p>
      ) : error || !po ? (
        <p role="alert" className="py-10 text-center text-sm text-red-600">{error || 'PO tidak ditemukan.'}</p>
      ) : (
        <div>
          <DetailCard items={[
            ['Nomor PO', po.nomorPo],
            ['Tanggal PO', formatDate(po.tanggalPo)],
            ['Status', <StatusBadge key="s" tone={STATUS_TONE[po.status] ?? 'gray'}>{po.status}</StatusBadge>],
            ['Disubmit', po.submittedAt ? formatDate(po.submittedAt.slice(0, 10)) : '-'],
          ]} />
          {po.status === 'DRAFT' && <p className="mt-4 text-sm text-amber-700">PO masih berupa draf. Submit PO untuk membekukan harga dan mengizinkan penerimaan barang.</p>}
          {po.cancelReason && <p className="mt-4 text-sm text-red-600">Alasan Pembatalan: {po.cancelReason}</p>}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
            <section aria-labelledby="detail-po-supplier">
              <h3 id="detail-po-supplier" className={sectionTitleClass}>Tujuan Pemesanan (Supplier)</h3>
              <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
                <table aria-label="Data supplier PO" className="w-full text-left border-collapse">
                  <thead><tr><th scope="row" className={`${infoLabelClass} font-normal`}>Data Supplier</th><td className={`${infoValueClass} font-semibold`}>{po.supplierName}</td></tr></thead>
                  <tbody>
                    {[
                      ['Nama Perusahaan', po.supplierName],
                      ['Alamat / Telp', [po.supplierAddress, po.supplierPhone].filter(Boolean).join(' / ')],
                      ['NPWP', po.supplierNpwp || ''],
                      ['No A/C (Bank)', po.supplierBank || ''],
                      ['PIC / Telp', po.picSupplier],
                    ].map(([label, value]) => <tr key={label}><th scope="row" className={`${infoLabelClass} font-normal`}>{label}</th><td className={infoValueClass}>{value}</td></tr>)}
                  </tbody>
                </table>
              </div>
            </section>
            <section aria-labelledby="detail-po-pemesan">
              <h3 id="detail-po-pemesan" className={sectionTitleClass}>Pemesan</h3>
              <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
                <table aria-label="Data pemesan PO" className="w-full text-left border-collapse">
                  <thead><tr><th colSpan={2} className={`${cellClass} text-sm font-semibold text-gray-900`}>{PEMESAN.nama}</th></tr></thead>
                  <tbody>
                    {[
                      ['NPWP', PEMESAN.npwp],
                      ['Alamat Pengiriman', PEMESAN.alamatPengiriman],
                      ['No SPK', purchaseOrderSpk(po.barang) || '-'],
                      ['PIC / Telp', picPemesanText(profile?.poPic ?? null) || '-'],
                    ].map(([label, value]) => <tr key={label}><th scope="row" className={`${infoLabelClass} font-normal`}>{label}</th><td className={infoValueClass}>{value}</td></tr>)}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
          <h3 className="mb-2 text-sm font-semibold text-gray-900">Daftar / Spesifikasi Barang yang Dipesan</h3>
          <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white mb-4">
            <table className="w-full text-left text-sm whitespace-nowrap border-collapse">
              <thead className={THEAD}><tr>
                {['No', 'Kode Barang', 'Nama Item / Barang', 'Satuan', 'No SPK', 'Jumlah', 'Diterima', 'Sisa', 'Harga/Sat', 'Diskon', 'Total Harga'].map((label) => <th key={label} scope="col" className={cellClass}>{label}</th>)}
              </tr></thead>
              <tbody className="text-gray-800">
                {po.barang.map((barang, index) => (
                  <tr key={index}>
                    <td className={cellClass}>{index + 1}</td>
                    <td className={cellClass}>{barang.kodeBarang}</td>
                    <td className={cellClass}>{barang.namaBarang}</td>
                    <td className={cellClass}>{barang.satuan}</td>
                    <td className={cellClass}>{barang.noSpk || '-'}</td>
                    <td className={cellClass}>{formatAngka(barang.jumlah)}</td>
                    <td className={cellClass}>{formatAngka(barang.qtyReceived ?? 0)}</td>
                    <td className={cellClass}>{formatAngka(barang.sisa ?? barang.jumlah)}</td>
                    <td className={cellClass}>{formatRupiah(barang.hargaSatuan)}</td>
                    <td className={cellClass}>{formatRupiah(barang.diskon)}</td>
                    <td className={cellClass}>{formatRupiah(barang.jumlah * barang.hargaSatuan - barang.diskon)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <dl className="ml-auto max-w-md space-y-2 rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm">
            {[
              ['Total Setelah Diskon', formatRupiah(po.subtotal)],
              ['DPP Nilai Lain', formatRupiah(po.dppLain)],
              [`PPN (${formatAngka(po.persenPpn)}%)`, formatRupiah(po.nilaiPpn)],
              ['Total Setelah PPN', formatRupiah(po.subtotal + po.nilaiPpn)],
              ['Jasa', formatRupiah(po.jasa)],
              ['Grand Total', formatRupiah(po.grandTotal)],
            ].map(([label, value]) => <div key={label} className={`flex items-center justify-between gap-4 ${label === 'Grand Total' ? 'border-t border-gray-200 pt-3 text-base font-semibold' : ''}`}><dt className="text-gray-500">{label}</dt><dd className="text-right font-medium text-gray-900">{value}</dd></div>)}
          </dl>
          {canReview && po.approvalRequestId !== null && (
            <Link href={lihatPermintaanPoPath(po.approvalRequestId)} className="inline-block mt-6 text-sm font-semibold text-primary hover:underline">Lihat Permintaan Pembelian Asal</Link>
          )}
        </div>
      )}
    </div>
  );
}
