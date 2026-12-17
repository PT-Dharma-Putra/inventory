import { useState } from "react";
import { Printer } from "lucide-react";
import DetailSheet from "@/shared/components/DetailSheet";
import { Button } from "@/components/ui/button";
import { cetakTransaksi } from "../cetak";
import type { OutboundRow } from "@/domains/inventory/types";
import { cancelOutbound } from "@/domains/inventory/api";
import BatalkanTransaksi, { InfoPembatalan } from "../../BatalkanTransaksi";
import { AksiPengajuan, TombolEdit } from "../AksiEdit";
import { bisaEdit, PESAN_TIDAK_BISA_EDIT } from "../edit-rules";
import { detailItemTampil } from "../form-utils";
import { formatDate, formatDateTime } from "@/shared/lib/format-date";
import { cn } from '@/lib/utils';
import { TABLE, TD, TH, THEAD } from '@/shared/components/table-styles';

// Panel rincian transaksi: header, semua barang, dan status edit; aksi transaksi ada di footer.
export default function RincianTrxSheet({
  trx,
  position,
  onPrev,
  onNext,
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
  position?: { index: number; total: number };
  onPrev?: () => void;
  onNext?: () => void;
  canUpdate: boolean;
  userId?: number;
  requesting: number | null;
  onClose: () => void;
  onEdit: (trx: OutboundRow, lineIndex: number) => void;
  onAjukan: (trx: OutboundRow) => void;
  onRiwayat: (id: number) => void;
  onCancelled: (updated: OutboundRow) => void;
}) {
  const [printing, setPrinting] = useState(false);
  const [printError, setPrintError] = useState("");
  const cetak = async () => {
    setPrinting(true);
    setPrintError("");
    try {
      await cetakTransaksi([trx]);
    } catch (err) {
      setPrintError(err instanceof Error ? err.message : "Gagal menyiapkan dokumen cetak.");
    } finally {
      setPrinting(false);
    }
  };
  return (
    <DetailSheet
      open
      onOpenChange={(open) => { if (!open) onClose(); }}
      title="Rincian Barang Keluar"
      subtitle={trx.noTransaksi ?? trx.id}
      position={position}
      onPrev={onPrev}
      onNext={onNext}
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          {printError && <p role="alert" className="mr-auto text-xs text-red-600">{printError}</p>}
          <Button type="button" variant="outline" size="sm" onClick={cetak} disabled={printing} className="inline-flex items-center gap-1.5">
            <Printer className="h-3.5 w-3.5" />
            {printing ? "Menyiapkan cetak..." : "Cetak"}
          </Button>
          <AksiPengajuan trx={trx} canUpdate={canUpdate} userId={userId} requesting={requesting} onAjukan={onAjukan} onRiwayat={onRiwayat} />
          <BatalkanTransaksi row={trx} cancel={cancelOutbound} label="barang keluar" onDone={onCancelled} />
        </div>
      }
    >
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
                <th scope="col" className={cn(TH, 'text-center')}>Aksi</th>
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

        {!trx.cancelledAt && (
          <p className="mt-4 text-sm text-gray-600">
            {bisaEdit(trx, userId) ? "Disetujui superadmin. Transaksi dapat diedit satu kali." : PESAN_TIDAK_BISA_EDIT}
          </p>
        )}
      </div>
    </DetailSheet>
  );
}
