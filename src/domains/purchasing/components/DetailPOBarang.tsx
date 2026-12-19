"use client";

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { useCan } from '@/domains/auth/user-context';
import { formatAngka, formatRupiah } from '@/domains/ppic/data/dokubah';
import { cancelPurchaseOrder, closePurchaseOrder, getPurchaseOrder, submitPurchaseOrder } from '@/domains/purchasing/api';
import { editPoPath, lihatPermintaanPoPath, picPemesanText, po_barang_path, purchaseOrderSpk } from '@/domains/purchasing/data/pembelian';
import { printPurchaseOrder } from '@/domains/purchasing/export/print-po';
import { useCompanyProfile } from '@/domains/purchasing/use-company-profile';
import StatusBadge from '@/shared/components/StatusBadge';
import { PO_STATUS_LABEL, STATUS_TONE } from './POBarang';
import AlasanPoDialog from './AlasanPoDialog';
import { confirmAction } from '@/shared/components/ConfirmHost';
import { useApiData } from '@/shared/lib/use-api-data';
import { formatDate, formatDateTime } from '@/shared/lib/format-date';
import { DetailCard } from '@/shared/components/DetailFields';
import { CARD, CELL_NUMBER, TABLE, TD, TH, THEAD, TR } from '@/shared/components/table-styles';
import { PajakBadge, PartyCard } from './PurchaseOrderSections';
import { Button, buttonVariants } from '@/components/ui/button';
import PageTitle from '@/shared/components/PageTitle';

const numTd = `${TD} ${CELL_NUMBER} ${CARD.td}`;
const numTh = `${TH} text-right ${CARD.th}`;

export default function DetailPOBarang() {
  const { id } = useParams<{ id: string }>();
  const canView = useCan('purchase-order.view');
  const canUpdate = useCan('purchase-order.update');
  const canCancel = useCan('purchase-order.cancel');
  const canReview = useCan('purchase-request.approve');
  const { data: profile } = useCompanyProfile();
  const { data: po, loading, error, reload } = useApiData(
    () => canView ? getPurchaseOrder(id) : Promise.resolve(null),
    `purchase-order-detail|${id}|${canView}`,
    'Gagal memuat detail PO.',
  );
  const [dialog, setDialog] = useState<'cancel' | 'close' | null>(null);
  const [sending, setSending] = useState(false);
  const [actionError, setActionError] = useState('');

  const received = po?.barang.some((line) => (line.qtyReceived ?? 0) > 0) ?? false;
  const showSubmit = canView && canUpdate && po?.status === 'DRAFT';
  const showCancel = canView && canCancel && (po?.status === 'DRAFT' || (po?.status === 'ISSUED' && !received));
  const showClose = canView && canCancel && po?.status === 'PARTIALLY_RECEIVED';
  const draft = po?.status === 'DRAFT';
  const spk = po ? purchaseOrderSpk(po.barang) : '';
  const mixedSpk = (po ? new Set(po.barang.map((line) => line.noSpk).filter(Boolean)).size : 0) > 1;
  const hasDiskon = po?.barang.some((line) => line.diskon > 0) ?? false;
  const remaining = (po?.barang ?? []).filter((line) => (line.sisa ?? 0) > 0);

  const submit = async () => {
    if (!po || sending) return;
    if (!(await confirmAction({ title: `Submit PO ${po.nomorPo}?`, description: 'Harga dan barang dibekukan, PO tidak bisa diedit lagi, dan penerimaan barang mulai bisa dicatat.', confirmLabel: 'Submit' }))) return;
    setSending(true);
    setActionError('');
    try {
      await submitPurchaseOrder(po.id);
      reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal submit PO.');
    } finally {
      setSending(false);
    }
  };

  const print = async () => {
    if (!po || sending) return;
    setSending(true);
    setActionError('');
    try {
      await printPurchaseOrder(po);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal mencetak PO.');
    } finally {
      setSending(false);
    }
  };

  const actions = canView && po ? (
    <>
      {showSubmit && <Link href={editPoPath(po.id)} aria-disabled={sending} className={buttonVariants({ variant: 'outline' })}>Edit</Link>}
      {showCancel && <Button type="button" variant="outline" disabled={sending} onClick={() => setDialog('cancel')} className="border-red-300 text-red-600 hover:bg-red-50 hover:text-red-600">Batalkan</Button>}
      {showClose && <Button type="button" variant="outline" disabled={sending} onClick={() => setDialog('close')} className="border-red-300 text-red-600 hover:bg-red-50 hover:text-red-600">Tutup sisa PO</Button>}
      <Button type="button" variant="outline" disabled={sending} onClick={() => void print()}>Cetak</Button>
      {showSubmit && <Button type="button" disabled={sending} onClick={() => void submit()}>{sending ? 'Memproses...' : 'Submit'}</Button>}
    </>
  ) : undefined;

  return (
    <div className="pb-10">
      <PageTitle title={po?.nomorPo ?? 'Detail PO'} badge={po && <StatusBadge tone={STATUS_TONE[po.status] ?? 'gray'}>{PO_STATUS_LABEL[po.status] ?? po.status}</StatusBadge>} back={{ href: po_barang_path, label: 'Kembali ke PO Barang' }} actions={actions} />
      {dialog === 'cancel' && po && (
        <AlasanPoDialog
          title={`Batalkan PO ${po.nomorPo}`}
          note="PO yang dibatalkan tidak bisa diedit atau dibuka lagi. Barang pada PO ini bisa dipesan ulang lewat PO baru."
          confirmLabel="Batalkan PO"
          busyLabel="Membatalkan..."
          onClose={() => setDialog(null)}
          onConfirm={async (reason) => { await cancelPurchaseOrder(po.id, reason); setDialog(null); reload(); }}
        />
      )}
      {dialog === 'close' && po && (
        <AlasanPoDialog
          title={`Tutup sisa PO ${po.nomorPo}`}
          note={<>
            <p>Sisa barang tidak akan datang, bisa dipesan lagi lewat PO baru, dan penutupan ini tidak bisa dibatalkan.</p>
            <ul className="mt-2 list-disc pl-5">{remaining.map((line) => <li key={line.id}>{line.namaBarang}: sisa {formatAngka(line.sisa ?? 0)} {line.satuan}</li>)}</ul>
          </>}
          confirmLabel="Tutup sisa PO"
          busyLabel="Menutup..."
          onClose={() => setDialog(null)}
          onConfirm={async (reason) => { await closePurchaseOrder(po.id, reason); setDialog(null); reload(); }}
        />
      )}
      {!canView ? (
        <p role="alert" className="py-10 text-center text-sm text-gray-500">Anda tidak memiliki izin untuk melihat PO Barang.</p>
      ) : loading ? (
        <p role="status" className="py-10 text-center text-sm text-gray-500">Memuat detail PO...</p>
      ) : error || !po ? (
        <p role="alert" className="py-10 text-center text-sm text-red-600">{error || 'PO tidak ditemukan.'}</p>
      ) : (
        <div>
          <DetailCard items={[
            ['Tanggal', formatDate(po.tanggalPo)],
            ...(spk ? [['No. SPK', spk] as const] : []),
            ...(po.submittedAt ? [['Disubmit', formatDate(po.submittedAt.slice(0, 10))] as const] : []),
            ...(canReview && po.approvalRequestId !== null ? [['Permintaan asal', <Link key="r" href={lihatPermintaanPoPath(po.approvalRequestId)} className="text-primary hover:underline">#{po.approvalRequestId}</Link>] as const] : []),
          ]} />
          {po.status === 'DRAFT' && <p className="mt-4 text-sm text-amber-700">PO masih berupa draf. Submit PO untuk membekukan harga dan mengizinkan penerimaan barang.</p>}
          {actionError && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-600">{actionError}</p>}
          {po.status === 'CANCELLED' && <p className="mt-4 text-sm text-red-600">Dibatalkan{po.cancelledAt ? ` pada ${formatDateTime(po.cancelledAt)}` : ''}. Alasan: {po.cancelReason || '-'}</p>}
          {po.status === 'CLOSED' && <p className="mt-4 text-sm text-gray-700">Sisa PO ditutup{po.closedAt ? ` pada ${formatDateTime(po.closedAt)}` : ''}. Alasan: {po.closeReason || '-'}</p>}
          <div className="mb-4 mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <PartyCard
              title="Supplier"
              name={po.supplierName}
              badge={<PajakBadge pajak={po.supplierPajak} />}
              rows={[['NPWP', po.supplierNpwp], ['Alamat', po.supplierAddress], ['Telepon', po.supplierPhone], ['PIC', po.picSupplier], ['Rekening', po.supplierBank]]}
            />
            <PartyCard
              title="Penerima"
              name={po.companyName ?? profile?.name}
              rows={[
                ['NPWP', po.companyNpwp ?? profile?.npwp],
                ['Alamat kirim', po.companyAddress ?? profile?.address],
                ['PIC', picPemesanText(profile?.poPic ?? null)],
                ...((po.companyPhone ?? profile?.phone) ? [['Telepon', po.companyPhone ?? profile?.phone] as const] : []),
              ]}
            />
          </div>
          <h3 className="mb-2 text-sm font-semibold text-gray-900">Barang</h3>
          <div className="mb-4 overflow-x-auto rounded-lg border border-gray-200 bg-white">
            <table aria-label="Barang PO" className={`${TABLE} ${CARD.table}`}>
              <thead className={`${THEAD} ${CARD.theadHide}`}><tr>
                <th scope="col" className={`${TH} w-px`}>No</th>
                <th scope="col" className={TH}>Nama barang</th>
                <th scope="col" className={numTh}>Jumlah</th>
                {!draft && <th scope="col" className={numTh}>Diterima</th>}
                {!draft && <th scope="col" className={numTh}>Sisa</th>}
                <th scope="col" className={numTh}>Harga</th>
                {hasDiskon && <th scope="col" className={numTh}>Diskon</th>}
                <th scope="col" className={numTh}>Total</th>
              </tr></thead>
              <tbody className={CARD.tbody}>
                {po.barang.map((barang, index) => (
                  <tr key={barang.id ?? index} className={`${TR} ${CARD.tr}`}>
                    <td className={`${TD} ${CARD.hide}`}>{index + 1}</td>
                    <td className={`${TD} ${CARD.td} ${CARD.title} text-left`}>
                      <div className="font-medium text-gray-900">{barang.namaBarang}</div>
                      <div className="text-xs text-gray-500">{[barang.kodeBarang, mixedSpk && barang.noSpk].filter(Boolean).join(' · ')}</div>
                    </td>
                    <td data-label="Jumlah" className={numTd}>{formatAngka(barang.jumlah)} {barang.satuan}</td>
                    {!draft && <td data-label="Diterima" className={numTd}>{formatAngka(barang.qtyReceived ?? 0)}</td>}
                    {!draft && <td data-label="Sisa" className={numTd}>{formatAngka(barang.sisa ?? barang.jumlah)}</td>}
                    <td data-label="Harga" className={numTd}>{formatRupiah(barang.hargaSatuan)}</td>
                    {hasDiskon && <td data-label="Diskon" className={numTd}>{barang.diskon > 0 ? formatRupiah(barang.diskon) : '-'}</td>}
                    <td data-label="Total" className={`${numTd} font-medium text-gray-900`}>{formatRupiah(barang.jumlah * barang.hargaSatuan - barang.diskon)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <dl className="ml-auto max-w-md space-y-2 rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm">
            {[
              ['Subtotal', formatRupiah(po.subtotal)],
              ['DPP', formatRupiah(po.dppLain)],
              [`PPN (${formatAngka(po.persenPpn)}%)`, formatRupiah(po.nilaiPpn)],
              ...(po.jasa > 0 ? [['Setelah PPN', formatRupiah(po.subtotal + po.nilaiPpn)], ['Jasa', formatRupiah(po.jasa)]] : []),
              ['Total', formatRupiah(po.grandTotal)],
            ].map(([label, value]) => <div key={label} className={`flex items-center justify-between gap-4 ${label === 'Total' ? 'border-t border-gray-200 pt-3 text-base font-semibold' : ''}`}><dt className="text-gray-500">{label}</dt><dd className="text-right font-medium tabular-nums text-gray-900">{value}</dd></div>)}
          </dl>
        </div>
      )}
    </div>
  );
}
