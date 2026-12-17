import React, { useState } from "react";
import { ChevronRight } from "lucide-react";
import type { OutboundRow } from "@/domains/inventory/types";
import { roundQty } from "@/shared/lib/input";
import SortableTh, { type Sort } from "@/shared/components/SortableTh";
import ScrollableTable, { STICKY_HEAD_CLASS } from "@/shared/components/ScrollableTable";
import SelectAllCheckbox from "@/shared/components/SelectAllCheckbox";
import { BadgeDibatalkan } from "../BatalkanTransaksi";
import { AksiPengajuan, TombolEdit } from "./AksiEdit";
import { formatDate } from "@/shared/lib/format-date";
import { cn } from '@/lib/utils';
import { TABLE, TD, TD_EMPTY, TH, THEAD } from '@/shared/components/table-styles';

type Props = {
  rows: OutboundRow[];
  // Nomor baris halaman ini dimulai setelah baris sebanyak ini (halaman sebelumnya).
  noOffset: number;
  loading: boolean;
  error: string;
  sort: Sort;
  onSort: (key: string) => void;
  isSelected: (id: number) => boolean;
  allChecked: boolean;
  onToggle: (trx: OutboundRow) => void;
  onToggleAll: () => void;
  canUpdate: boolean;
  userId?: number;
  requesting: number | null;
  // Transaksi yang rinciannya sedang terbuka di panel kanan.
  openedId?: number;
  onRincian: (trx: OutboundRow) => void;
  onEdit: (trx: OutboundRow, lineIndex: number) => void;
  onAjukan: (trx: OutboundRow) => void;
  onRiwayat: (id: number) => void;
};

export default function BarangKeluarTable({
  rows, noOffset, loading, error, sort, onSort, isSelected, allChecked, onToggle, onToggleAll,
  canUpdate, userId, requesting, openedId, onRincian, onEdit, onAjukan, onRiwayat,
}: Props) {
  // Transaksi yang sedang disorot kursor; semua barisnya ikut disorot
  const [hoverTrx, setHoverTrx] = useState<number | null>(null);
  // Transaksi yang rincian barangnya sedang dibuka di tabel
  const [expanded, setExpanded] = useState<Set<number>>(() => new Set());
  const toggleExpand = (id: number) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const editProps = { canUpdate, userId, onEdit };

  return (
    <ScrollableTable ariaLabel="Tabel barang keluar">
      <table className={cn(TABLE, 'whitespace-nowrap')}>
        <thead className={`${STICKY_HEAD_CLASS} ${THEAD}`}>
          <tr>
            <th scope="col" className={cn(TH, 'text-center')}>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <SelectAllCheckbox
                  ariaLabel="Centang semua transaksi"
                  checked={allChecked}
                  indeterminate={rows.some((trx) => isSelected(trx.id))}
                  onChange={onToggleAll}
                  disabled={loading || !!error || rows.length === 0}
                  className="w-4 h-4 accent-primary"
                />
              </label>
            </th>
            <th scope="col" className={TH}>
              No
            </th>
            <SortableTh
              label="Transaksi"
              sortKey="tanggal"
              sort={sort}
              onSort={onSort}
            />
            <SortableTh
              label="Client / SPK"
              sortKey="clientName"
              sort={sort}
              onSort={onSort}
            />
            <SortableTh
              label="Nama Item/Projek"
              sortKey="itemName"
              sort={sort}
              onSort={onSort}
            />
            <th scope="col" className={TH}>
              Pengambil
            </th>
            <th scope="col" className={TH}>
              Barang
            </th>
            <th scope="col" className={cn(TH, 'text-right')}>
              Jumlah
            </th>
            <th scope="col" className={cn(TH, 'text-center')}>
              Aksi
            </th>
          </tr>
        </thead>
        <tbody>
          {loading && (
            <tr>
              <td
                colSpan={9}
                className={TD_EMPTY}
              >
                Memuat data...
              </td>
            </tr>
          )}
          {!loading && error && (
            <tr>
              <td
                colSpan={9}
                className="px-6 py-10 text-center text-red-500"
              >
                {error}
              </td>
            </tr>
          )}
          {!loading &&
            !error &&
            rows.map((trx, trxIndex) => {
              const trxNo = noOffset + trxIndex + 1;
              // Satu transaksi punya satu warna zebra, satu sorotan hover, dan satu garis aksen di semua barisnya, termasuk baris rincian
              const aktif = hoverTrx === trx.id;
              const zebra = trxNo % 2 === 0 ? "bg-gray-50/60" : "bg-white";
              const garisKiri = `border-l-[3px] ${aktif ? "border-primary" : "border-transparent"}`;
              const terpilih = isSelected(trx.id);
              const terbuka = expanded.has(trx.id);
              const warna = terbuka || openedId === trx.id ? "bg-primary-tint shadow-[inset_3px_0_0_var(--primary)]" : terpilih ? "bg-primary-tint" : aktif ? "bg-primary/5" : zebra;
              const barisClass = `transition-colors group ${warna}`;
              const hoverProps = {
                "data-hover": aktif ? "true" : undefined,
                onMouseEnter: () => setHoverTrx(trx.id),
                onMouseLeave: () => setHoverTrx(null),
              };
              const banyak = trx.lines.length > 1;
              const pertama = trx.lines[0];
              const jumlah = roundQty(trx.lines.reduce((sum, l) => sum + l.qty, 0));
              // Nama yang bisa diklik membuka pop-up rincian transaksi
              const tombolRincian = (
                teks: React.ReactNode,
                className: string,
              ) => (
                <button
                  type="button"
                  onClick={() => onRincian(trx)}
                  aria-label={`Lihat rincian ${trx.id}`}
                  className={`text-left hover:underline ${className}`}
                >
                  {teks}
                </button>
              );
              return (
                <React.Fragment key={trx.id}>
                  <tr
                    {...hoverProps}
                    className={`${barisClass} border-t border-gray-200`}
                  >
                    <td className={cn(TD, 'text-center')}>
                      <input type="checkbox" aria-label={`Centang transaksi ${trx.noTransaksi ?? trx.id}`} checked={isSelected(trx.id)} onChange={() => onToggle(trx)} className="w-4 h-4 accent-primary cursor-pointer" />
                    </td>
                    <td className={`px-6 py-3 text-gray-500 ${garisKiri}`}>
                      <div className="flex items-center gap-2">
                        {banyak ? (
                          <button
                            type="button"
                            onClick={() => toggleExpand(trx.id)}
                            aria-expanded={terbuka}
                            aria-label={`${terbuka ? "Tutup" : "Buka"} rincian barang ${trx.id}`}
                            className="p-0.5 rounded text-gray-500 hover:text-gray-900 hover:bg-gray-200/60"
                          >
                            <ChevronRight
                              className={`w-4 h-4 transition-transform ${terbuka ? "rotate-90" : ""}`}
                            />
                          </button>
                        ) : (
                          <span className="w-5" />
                        )}
                        <span>{trxNo}.</span>
                      </div>
                    </td>

                    <td className={TD}>
                      <div className="flex flex-col items-start">
                        {tombolRincian(
                          trx.noTransaksi ?? trx.id,
                          "font-semibold text-gray-900",
                        )}
                        <span className="text-xs text-gray-500">
                          {formatDate(trx.date)}
                        </span>
                        <BadgeDibatalkan row={trx} />
                      </div>
                    </td>

                    <td className={TD}>
                      <div className="flex flex-col">
                        <span className="font-medium text-gray-900">
                          {trx.clientName}
                        </span>
                        <span className="text-xs text-gray-500">
                          {trx.spk}
                        </span>
                      </div>
                    </td>

                    <td className={cn(TD, 'text-gray-600')}>
                      {tombolRincian(trx.itemName, "text-gray-600")}
                    </td>

                    <td className={cn(TD, 'text-gray-700')}>
                      {pertama?.pic ?? "-"}
                    </td>

                    <td className={TD}>
                      <div className="flex flex-col items-start">
                        {tombolRincian(
                          pertama?.itemName ?? "-",
                          "font-medium text-gray-900",
                        )}
                        <span className="text-xs font-mono text-gray-500 mt-0.5">
                          {pertama?.itemCode ?? "-"}
                        </span>
                        {banyak && (
                          <span className="text-xs text-gray-400 mt-0.5">{`+${trx.lines.length - 1} barang lainnya`}</span>
                        )}
                      </div>
                    </td>

                    <td className={cn(TD, 'text-right font-bold text-gray-800')}>
                      {jumlah}
                    </td>

                    <td className={TD}>
                      {/* Menggunakan kontainer flex agar tombol berjejer rapi ke samping */}
                      <div className="flex items-center justify-center gap-2">
                        {/* Aksi pengajuan selalu terlihat pada baris transaksi. */}
                        {(!banyak || !terbuka) && pertama && <TombolEdit trx={trx} lineIndex={0} {...editProps} />}
                        <AksiPengajuan trx={trx} canUpdate={canUpdate} userId={userId} requesting={requesting} onAjukan={onAjukan} onRiwayat={onRiwayat} />
                      </div>
                    </td>
                  </tr>

                  {terbuka &&
                    banyak &&
                    trx.lines.map((line, lineIndex) => (
                      <tr
                        key={lineIndex}
                        {...hoverProps}
                        className={barisClass}
                      >
                        <td className={TD} />
                        <td className={`px-6 py-3 ${garisKiri}`} />
                        <td className={TD} />
                        <td className={TD} />
                        <td className={TD} />
                        <td className={TD} />
                        <td className="py-3 pl-12 pr-6">
                          <div className="flex flex-col">
                            <span className="font-medium text-gray-900">
                              {line.itemName}
                            </span>
                            <span className="text-xs font-mono text-gray-500 mt-0.5">
                              {line.itemCode ?? "-"}
                            </span>
                          </div>
                        </td>
                        <td className={cn(TD, 'text-right font-bold text-gray-800')}>
                          {line.qty}
                        </td>
                        <td className={TD}>
                          <div className="flex items-center justify-center gap-2">
                            <TombolEdit trx={trx} lineIndex={lineIndex} {...editProps} />
                          </div>
                        </td>
                      </tr>
                    ))}
                </React.Fragment>
              );
            })}
          {!loading && !error && rows.length === 0 && (
            <tr>
              <td
                colSpan={9}
                className="px-6 py-10 text-center text-gray-400 italic"
              >
                Data tidak ditemukan untuk filter tersebut.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </ScrollableTable>
  );
}
