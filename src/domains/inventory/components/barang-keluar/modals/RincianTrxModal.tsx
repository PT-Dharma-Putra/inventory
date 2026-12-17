import Modal from "@/shared/components/Modal";
import type { OutboundRow } from "@/domains/inventory/types";
import { cancelOutbound } from "@/domains/inventory/api";
import BatalkanTransaksi, { InfoPembatalan } from "../../BatalkanTransaksi";
import { AksiPengajuan, TombolEdit } from "../AksiEdit";
import { bisaEdit, PESAN_TIDAK_BISA_EDIT } from "../edit-rules";
import { detailItemTampil } from "../form-utils";
import { formatDate, formatDateTime } from "@/shared/lib/format-date";
import { cn } from '@/lib/utils';
import { TABLE, TD, TH, THEAD } from '@/shared/components/table-styles';

// Pop-up rincian transaksi: header, semua barang, dan status edit
export default function RincianTrxModal({
  trx,
  canUpdate,
  userId,
  requesting,
  onClose,
  onEdit,
  onAjukan,
  onRiwayat,
  onCancelled,
}: {
  trx: OutboundRow;
  canUpdate: boolean;
  userId?: number;
  requesting: number | null;
  onClose: () => void;
  onEdit: (trx: OutboundRow, lineIndex: number) => void;
  onAjukan: (trx: OutboundRow) => void;
  onRiwayat: (id: number) => void;
  onCancelled: (updated: OutboundRow) => void;
}) {
  return (
    <Modal title="Rincian Barang Keluar" size="lg" onClose={onClose}>
      <div>
        <InfoPembatalan row={trx} />
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 mb-6 text-sm">
          {(
            [
              ["No. Transaksi", trx.noTransaksi ?? trx.id],
              ["Tanggal", formatDate(trx.date)],
              ["Client", trx.clientName],
              [trx.recipientType === "INTERNAL" ? "ID Stok / Internal" : "SPK", trx.spk],
              ["Nama Item/Projek", trx.itemName],
              ["Pengambil", trx.lines[0]?.pic ?? "-"],
              ["Dicatat", formatDateTime(trx.createdAt)],
            ] as const
          ).map(([k, v]) => (
            <div key={k} className="flex flex-col">
              <dt className="text-gray-500">{k}</dt>
              <dd className="font-semibold text-gray-900">{v}</dd>
            </div>
          ))}
        </dl>

        <dl className="mb-6 text-sm">
          <dt className="text-gray-500">Detail Item</dt>
          <dd className="font-semibold text-gray-900 whitespace-pre-wrap break-words">{detailItemTampil(trx) || "-"}</dd>
        </dl>

        <div className="overflow-x-auto border border-gray-200 rounded-lg">
          <table className={TABLE}>
            <thead className={THEAD}>
              <tr>
                <th scope="col" className={TH}>No</th>
                <th scope="col" className={TH}>Nama Barang</th>
                <th scope="col" className={TH}>Kode</th>
                <th scope="col" className={cn(TH, 'text-right')}>Jumlah</th>
                <th scope="col" className={cn(TH, 'text-center')}>Action</th>
              </tr>
            </thead>
            <tbody>
              {trx.lines.map((line, i) => (
                <tr key={i}>
                  <td className={cn(TD, 'text-gray-500')}>{i + 1}</td>
                  <td className={cn(TD, 'font-medium text-gray-900')}>{line.itemName}</td>
                  <td className={cn(TD, 'font-mono text-xs text-gray-500')}>{line.itemCode ?? "-"}</td>
                  <td className={cn(TD, 'text-right font-bold text-gray-800')}>{line.qty}</td>
                  <td className={TD}>
                    <div className="flex justify-center">
                      <TombolEdit trx={trx} lineIndex={i} canUpdate={canUpdate} userId={userId} onEdit={onEdit} onBuka={onClose} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4">
          <BatalkanTransaksi row={trx} cancel={cancelOutbound} label="barang keluar" onDone={onCancelled} />
        </div>
        {!trx.cancelledAt && (
          <p className="mt-4 text-sm text-gray-600">
            {bisaEdit(trx, userId) ? "Disetujui superadmin. Transaksi dapat diedit satu kali." : PESAN_TIDAK_BISA_EDIT}
          </p>
        )}
        <AksiPengajuan trx={trx} canUpdate={canUpdate} userId={userId} requesting={requesting} onAjukan={onAjukan} onRiwayat={onRiwayat} />
      </div>
    </Modal>
  );
}
