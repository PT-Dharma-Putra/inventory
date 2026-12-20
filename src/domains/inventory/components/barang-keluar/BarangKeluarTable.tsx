import React, { useState } from "react";
import SkeletonRows from "@/shared/components/SkeletonRows";
import { ChevronRight, ChevronsDownUp, ChevronsUpDown } from "lucide-react";
import type { OutboundRow } from "@/domains/inventory/types";
import { roundQty } from "@/shared/lib/input";
import SortableTh, { type Sort } from "@/shared/components/SortableTh";
import ScrollableTable, { STICKY_HEAD_CLASS } from "@/shared/components/ScrollableTable";
import SelectAllCheckbox from "@/shared/components/SelectAllCheckbox";
import { BadgeDibatalkan } from "../BatalkanTransaksi";
import { AksiPengajuan, TombolEdit } from "./AksiEdit";
import { formatDate } from "@/shared/lib/format-date";
import { cn } from '@/lib/utils';
import { CARD, PIN_ACTIVE, PIN_TINT, PIN_ZEBRA, pin, ROW_FOCUS, ROW_IGNORE, TABLE, TD, TH, THEAD } from '@/shared/components/table-styles';

// Lebar kolom (px). Kolom yang dibekukan (centang, chevron, No, Transaksi di kiri; Aksi di kanan) wajib tetap.
const WIDTHS = [44, 32, 48, 176, 0, 0, 0, 0, 0, 150];
const PIN_LEFT = 4;
const PIN_RIGHT = 1;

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
  // Jumlah transaksi terpilih; selama 0, centang baris tersembunyi sampai baris di-hover (pola Data Barang).
  selectedCount: number;
  onToggle: (trx: OutboundRow) => void;
  onToggleAll: () => void;
  canUpdate: boolean;
  userId?: number;
  requesting: number | null;
  // Transaksi yang rinciannya sedang terbuka di panel kanan.
  openedId?: number;
  /** Kelas baris yang baru disimpan (useSavedRow). */
  savedClass?: (id: number) => string | undefined;
  onRincian: (trx: OutboundRow) => void;
  onEdit: (trx: OutboundRow, lineIndex: number) => void;
  onAjukan: (trx: OutboundRow) => void;
  onRiwayat: (id: number) => void;
};

export default function BarangKeluarTable({
  rows, noOffset, loading, error, sort, onSort, isSelected, allChecked, selectedCount, onToggle, onToggleAll,
  canUpdate, userId, requesting, openedId, savedClass, onRincian, onEdit, onAjukan, onRiwayat,
}: Props) {
  // Transaksi yang sedang disorot kursor; semua barisnya ikut disorot
  const [hoverTrx, setHoverTrx] = useState<number | null>(null);
  // Transaksi yang rincian barangnya sedang dibuka di tabel
  const [expanded, setExpanded] = useState<Set<number>>(() => new Set());
  const setOpen = (id: number, open: boolean) =>
    setExpanded((prev) => {
      if (prev.has(id) === open) return prev;
      const next = new Set(prev);
      if (open) next.add(id);
      else next.delete(id);
      return next;
    });
  const toggleExpand = (id: number) => setOpen(id, !expanded.has(id));
  const expandable = rows.filter((trx) => trx.lines.length > 1);
  const allOpen = expandable.length > 0 && expandable.every((trx) => expanded.has(trx.id));
  const toggleAllOpen = () => setExpanded(allOpen ? new Set() : new Set(expandable.map((trx) => trx.id)));
  const editProps = { canUpdate, userId, onEdit };
  // Props sel beku: className (digabung dengan `cls`) dan style.
  const at = (i: number, cls = '', head = false) => {
    const p = pin(WIDTHS, i, PIN_LEFT, PIN_RIGHT, head);
    return { className: cn(cls, p.className), style: p.style };
  };

  return (
    <ScrollableTable tableId="inventory.barang-keluar" ariaLabel="Tabel barang keluar" reserve={112}>
      <table className={cn(TABLE, 'whitespace-nowrap', CARD.table)} data-cards>
        <thead className={`${STICKY_HEAD_CLASS} ${THEAD} ${CARD.thead}`}>
          <tr className={CARD.headRow}>
            <th scope="col" {...at(0, cn(TH, 'text-center', CARD.thSort), true)}>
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
            <th scope="col" {...at(1, cn(TH, 'px-1 text-center', CARD.th), true)}>
              {expandable.length > 0 && (
                <button
                  type="button"
                  onClick={toggleAllOpen}
                  aria-label={allOpen ? 'Tutup semua rincian' : 'Buka semua rincian'}
                  title={allOpen ? 'Tutup semua' : 'Buka semua'}
                  className="p-0.5 rounded text-gray-500 hover:text-gray-900 hover:bg-gray-200/60"
                >
                  {allOpen ? <ChevronsDownUp className="w-4 h-4" /> : <ChevronsUpDown className="w-4 h-4" />}
                </button>
              )}
            </th>
            <th scope="col" {...at(2, cn(TH, 'px-2 text-right', CARD.th), true)}>
              No
            </th>
            <SortableTh label="Transaksi" sortKey="tanggal" sort={sort} onSort={onSort} {...at(3, cn('px-(--cell-x) h-10 whitespace-nowrap', CARD.thSort), true)} />
            <SortableTh label="Klien / SPK" sortKey="clientName" sort={sort} onSort={onSort} className={cn('px-(--cell-x) h-10 whitespace-nowrap', CARD.thSort)} />
            <SortableTh label="Proyek" sortKey="itemName" sort={sort} onSort={onSort} className={cn('px-(--cell-x) h-10 w-full min-w-48', CARD.thSort)} />
            <th scope="col" className={cn(TH, CARD.th)}>
              Pengambil
            </th>
            <th scope="col" className={cn(TH, CARD.th)}>
              Barang
            </th>
            <th scope="col" className={cn(TH, 'w-px text-right', CARD.th)}>
              Jumlah
            </th>
            <th scope="col" {...at(9, cn(TH, 'text-center', CARD.th), true)}>
              Aksi
            </th>
          </tr>
        </thead>
        <tbody className={CARD.tbody}>
          {loading && (
            <SkeletonRows cols={10} label="Memuat data..." cards />
          )}
          {!loading && error && (
            <tr className={CARD.full}>
              <td
                colSpan={10}
                className={cn("px-6 py-10 text-center text-red-500", CARD.full)}
              >
                {error}
              </td>
            </tr>
          )}
          {!loading &&
            !error &&
            rows.map((trx, trxIndex) => {
              const trxNo = noOffset + trxIndex + 1;
              // Satu transaksi punya satu warna zebra, satu sorotan hover, dan satu garis aksen di sel pertama semua barisnya, termasuk baris rincian
              const aktif = hoverTrx === trx.id;
              const terpilih = isSelected(trx.id);
              const terbuka = expanded.has(trx.id);
              const dibuka = terbuka || openedId === trx.id;
              const zebra = trxNo % 2 === 0 ? PIN_ZEBRA : "bg-white";
              const warna = dibuka || terpilih ? PIN_TINT : aktif ? PIN_ACTIVE : zebra;
              // Baris rincian putih (zebra hanya untuk baris transaksi), tetap ikut sorotan hover dan tanda terbuka.
              const warnaSub = dibuka ? PIN_TINT : aktif ? PIN_ACTIVE : "bg-white";
              const aksen = aktif || dibuka ? "shadow-[inset_3px_0_0_var(--primary)]" : "";
              const hoverProps = {
                "data-hover": aktif ? "true" : undefined,
                onMouseEnter: () => setHoverTrx(trx.id),
                onMouseLeave: () => setHoverTrx(null),
              };
              const banyak = trx.lines.length > 1;
              // Klik di mana saja pada baris membuka/menutup rincian, kecuali pada kontrol di dalamnya.
              const rowProps = banyak ? {
                "aria-expanded": terbuka,
                tabIndex: 0,
                onClick: (event: React.MouseEvent<HTMLTableRowElement>) => {
                  if (!event.currentTarget.contains(event.target as Node)) return;
                  if ((event.target as Element).closest(ROW_IGNORE)) return;
                  toggleExpand(trx.id);
                },
                onKeyDown: (event: React.KeyboardEvent<HTMLTableRowElement>) => {
                  if (event.target !== event.currentTarget) return;
                  if (event.key === "Enter" || event.key === "ArrowRight") setOpen(trx.id, true);
                  else if (event.key === "ArrowLeft") setOpen(trx.id, false);
                  else return;
                  event.preventDefault();
                },
              } : {
                // Baris satu barang tidak punya rincian untuk dibuka: klik baris membuka panel rincian.
                tabIndex: 0,
                onClick: (event: React.MouseEvent<HTMLTableRowElement>) => {
                  if (!event.currentTarget.contains(event.target as Node)) return;
                  if ((event.target as Element).closest(ROW_IGNORE)) return;
                  onRincian(trx);
                },
                onKeyDown: (event: React.KeyboardEvent<HTMLTableRowElement>) => {
                  if (event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " ")) return;
                  event.preventDefault();
                  onRincian(trx);
                },
              };
              const rowClass = `cursor-pointer ${ROW_FOCUS}`;
              const pertama = trx.lines[0];
              const jumlah = roundQty(trx.lines.reduce((sum, l) => sum + l.qty, 0));
              return (
                <React.Fragment key={trx.id}>
                  <tr
                    {...hoverProps}
                    {...rowProps}
                    className={cn("transition-colors group border-t border-gray-200", warna, rowClass, savedClass?.(trx.id), CARD.tr, "max-sm:pr-16")}
                  >
                    <td {...at(0, cn(TD, 'text-center', aksen, CARD.expand, 'max-sm:right-9'))}>
                      <input type="checkbox" aria-label={`Centang transaksi ${trx.noTransaksi ?? trx.id}`} checked={isSelected(trx.id)} onChange={() => onToggle(trx)} className={cn("w-4 h-4 accent-primary cursor-pointer", selectedCount === 0 && "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100")} />
                    </td>
                    <td {...at(1, cn(TD, 'px-1 text-center', CARD.expand))}>
                      {banyak && (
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
                      )}
                    </td>
                    <td {...at(2, cn(TD, 'px-2 text-right tabular-nums text-gray-500', CARD.hide))}>
                      {trxNo}
                    </td>

                    <td data-label="Transaksi" {...at(3, cn(TD, CARD.td, CARD.title))}>
                      <div className="flex flex-col items-start">
                        {/* Nomor transaksi membuka panel rincian; klik di tempat lain pada baris membuka/menutup barangnya. */}
                        <button
                          type="button"
                          onClick={() => onRincian(trx)}
                          aria-label={`Lihat rincian ${trx.id}`}
                          className="text-left font-semibold text-primary hover:underline"
                        >
                          {trx.noTransaksi ?? trx.id}
                        </button>
                        <span className="text-xs text-gray-500">
                          {formatDate(trx.date)}
                        </span>
                        <BadgeDibatalkan row={trx} />
                      </div>
                    </td>

                    <td data-label="Klien / SPK" className={cn(TD, CARD.td)}>
                      <div className="flex flex-col">
                        <span className="font-medium text-gray-800">
                          {trx.clientName}
                        </span>
                        <span className="text-xs text-gray-500">
                          {trx.spk}
                        </span>
                      </div>
                    </td>

                    <td data-label="Proyek" className={cn(TD, 'w-full min-w-48 whitespace-normal break-words text-gray-600', CARD.td)} title={trx.itemName}>
                      <span className="line-clamp-2">{trx.itemName}</span>
                    </td>

                    <td data-label="Pengambil" className={cn(TD, 'text-gray-700', CARD.td)}>
                      {pertama?.pic ?? "-"}
                    </td>

                    <td data-label="Barang" className={cn(TD, CARD.td)}>
                      <div className="flex flex-col items-start">
                        <span className="font-medium text-gray-800">
                          {pertama?.itemName ?? "-"}
                        </span>
                        <span className="text-xs font-mono text-gray-500 mt-0.5">
                          {pertama?.itemCode ?? "-"}
                        </span>
                        {banyak && (
                          <span className="text-xs text-gray-400 mt-0.5">{`+${trx.lines.length - 1} barang lainnya`}</span>
                        )}
                      </div>
                    </td>

                    <td data-label="Jumlah" className={cn(TD, 'w-px text-right tabular-nums text-gray-800', CARD.td)}>
                      {jumlah}
                    </td>

                    <td data-label="Aksi" {...at(9, cn(TD, CARD.td))}>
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
                        {...rowProps}
                        tabIndex={undefined}
                        aria-expanded={undefined}
                        className={cn("transition-colors group", warnaSub, rowClass, CARD.tr)}
                      >
                        <td {...at(0, cn(TD, aksen, CARD.hide))} />
                        <td {...at(1, cn(TD, CARD.hide))} />
                        <td {...at(2, cn(TD, CARD.hide))} />
                        <td {...at(3, cn(TD, CARD.hide))} />
                        <td className={cn(TD, CARD.hide)} />
                        <td className={cn(TD, CARD.hide)} />
                        <td className={cn(TD, CARD.hide)} />
                        <td data-label="Barang" className={cn("py-3 pl-6 pr-6", CARD.td)}>
                          <div className="flex items-start gap-2">
                            <span aria-hidden className="text-gray-300 leading-5">{lineIndex === trx.lines.length - 1 ? "└" : "├"}</span>
                            <div className="flex flex-col">
                              <span className="font-medium text-gray-800">
                                {line.itemName}
                              </span>
                              <span className="text-xs font-mono text-gray-500 mt-0.5">
                                {line.itemCode ?? "-"}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td data-label="Jumlah" className={cn(TD, 'w-px text-right tabular-nums text-gray-800', CARD.td)}>
                          {line.qty}
                        </td>
                        <td data-label="Aksi" {...at(9, cn(TD, CARD.td))}>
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
            <tr className={CARD.full}>
              <td
                colSpan={10}
                className={cn("px-6 py-10 text-center text-gray-400 italic", CARD.full)}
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
