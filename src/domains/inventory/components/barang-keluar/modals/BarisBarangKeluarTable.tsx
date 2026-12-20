import { useEffect, useRef } from "react";
import JumlahPengambilanInput from "./JumlahPengambilanInput";
import { Minus, Plus, Trash2 } from "lucide-react";
import type { useItemSearch } from "@/domains/inventory/use-item-search";
import SearchableSelect from "@/shared/components/SearchableSelect";
import { peringatanJumlah, MAX_JUMLAH, barisManual, tambahSatu } from "../form-utils";
import {
  LINE_TABLE, LINE_THEAD, LINE_CARD_BLOCK, LINE_CARD_CELL, LINE_CARD_HEAD, LINE_CARD_ROW, LINE_CARD_WRAP, TOUCH_BTN, TOUCH_INPUT,
} from "@/shared/components/form-styles";
import { formCellClass, formHeadClass } from "../styles";
import type { BarisForm } from "../types";

// Tabel barang yang keluar: nama material (manual dipilih dari dropdown), dokubah, dan jumlah per baris.
export default function BarisBarangKeluarTable({
  baris,
  flashItemId,
  flashN = 0,
  itemSearch,
  pilihanMaterial,
  onPilihMaterial,
  patchBaris,
  setBaris,
  manualOnly = false,
}: {
  baris: BarisForm[];
  flashItemId: number | undefined;
  /** Naik tiap scan: dua animasi kembar bergantian supaya scan ulang barang yang sama menyala lagi. */
  flashN?: number;
  itemSearch: ReturnType<typeof useItemSearch>;
  pilihanMaterial: (b: BarisForm) => { value: string; label: string }[];
  onPilihMaterial: (key: string, itemId: string) => void;
  patchBaris: (key: string, patch: Partial<BarisForm>) => void;
  setBaris: (fn: (baris: BarisForm[]) => BarisForm[]) => void;
  manualOnly?: boolean;
}) {
  const adaBaris = baris.length > 0;
  // Baris baru (scan atau Input Manual) selalu ditambahkan di bawah; gulir sampai terlihat.
  const tbodyRef = useRef<HTMLTableSectionElement>(null);
  const jumlahSebelumnya = useRef(baris.length);
  useEffect(() => {
    if (baris.length > jumlahSebelumnya.current) tbodyRef.current?.lastElementChild?.scrollIntoView?.({ block: "nearest" });
    jumlahSebelumnya.current = baris.length;
  }, [baris.length]);
  // Pilih material dengan Enter: fokus pindah ke Pengambilan baris itu.
  const fokusPengambilan = (i: number) =>
    tbodyRef.current?.querySelectorAll("tr")[i]?.querySelector<HTMLInputElement>("input[aria-label^='Pengambilan']")?.focus();
  return (
    <div className={`mt-4 border-t border-l border-gray-300 rounded-sm ${LINE_CARD_WRAP}`}>
      <table className={`${LINE_TABLE} ${LINE_CARD_BLOCK}`}>
        <thead className={`${LINE_THEAD} ${LINE_CARD_HEAD}`}>
          <tr>
            <th scope="col" className={`${formHeadClass} w-10`}>
              No
            </th>
            <th
              scope="col"
              className={`${formHeadClass} min-w-48 text-left`}
            >
              Nama barang
            </th>
            <th scope="col" className={`${formHeadClass} min-w-24`}>
              Satuan/Vol
            </th>
            <th scope="col" className={`${formHeadClass} min-w-24`}>
              Kode
            </th>
            {/* <th scope="col" className={`${formHeadClass} min-w-28`}>
              Dokubah
            </th> */}
            <th scope="col" className={`${formHeadClass} min-w-36`}>
              Pengambilan
            </th>
            {adaBaris && (
              <th scope="col" className={`${formHeadClass} w-10`}>
                <span className="sr-only">Hapus</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody ref={tbodyRef} className={LINE_CARD_BLOCK}>
          {baris.length === 0 && (
            <tr>
              <td
                colSpan={5}
                className={`${formCellClass} px-4 py-8 text-center text-gray-400`}
              >
                {manualOnly ? "Belum ada barang. Tekan Input Manual untuk memilih material." : <>Belum ada barang. Tekan Scan Barang lalu scan QR
                barang, atau Input Manual untuk memilih material.</>}
              </td>
            </tr>
          )}
          {baris.map((b, i) => {
            // Baris manual yang belum dipilih materialnya belum punya nama untuk label tombolnya
            const nama = b.name || `baris ${i + 1}`;
            const lebihStok =
              b.itemId !== null && Number(b.qty) > b.stock;
            const warning = peringatanJumlah(b.qty) || (lebihStok ? `Jumlah melebihi stok ${b.stock} ${b.unit}.` : "");
            return (
              <tr
                key={b.key}
                id={
                  b.itemId === null
                    ? undefined
                    : `bk-baris-${b.itemId}`
                }
                className={
                  flashItemId === b.itemId
                    ? `${flashN % 2 ? 'flash-ok' : 'flash-ok-b'} transition-colors ${LINE_CARD_ROW}`
                    : `transition-colors ${LINE_CARD_ROW}`
                }
              >
                <td
                  className={`${formCellClass} text-center text-gray-700 max-md:hidden`}
                >
                  {i + 1}
                </td>
                {b.manual ? (
                  <td className={`${formCellClass} px-1 py-1 max-md:block max-md:border-0`}>
                    <SearchableSelect
                      value={
                        b.itemId === null ? "" : String(b.itemId)
                      }
                      onChange={(itemId) =>
                        onPilihMaterial(b.key, itemId)
                      }
                      onSearch={itemSearch.onSearch}
                      pending={itemSearch.pending}
                      options={pilihanMaterial(b)}
                      placeholder="Pilih material"
                      autoFocus={b.itemId === null}
                      emptyText="Material tidak ditemukan"
                      onPicked={() => fokusPengambilan(i)}
                      aria-label={`Nama material ${nama}`}
                      className="w-full px-2 py-1.5 border border-gray-300 rounded-md text-sm font-medium text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    />
                  </td>
                ) : (
                  <td
                    className={`${formCellClass} px-2 py-2 font-medium text-gray-800 max-md:block max-md:border-0`}
                  >
                    {b.name}
                  </td>
                )}
                <td
                  data-label="Satuan/Vol"
                  className={`${formCellClass} ${LINE_CARD_CELL} px-2 text-center text-gray-700`}
                >
                  {b.unit}
                </td>
                <td
                  data-label="Kode"
                  className={`${formCellClass} ${LINE_CARD_CELL} px-2 text-center font-mono text-xs text-gray-600`}
                >
                  {b.code}
                </td>
                {/* <td className={`${formCellClass} px-2 text-center`}>
                  <JumlahInput
                    validate={peringatanDokubah}
                    value={b.dokubah}
                    onValueChange={(dokubah) =>
                      patchBaris(b.key, { dokubah })
                    }
                    placeholder="Isi Dokubah"
                    aria-label={`Dokubah ${nama}`}
                    className="w-full min-w-28 border border-gray-300 rounded-md px-2 py-1.5 text-sm"
                  />
                </td> */}
                <td data-label="Pengambilan" className={`${formCellClass} ${LINE_CARD_CELL} px-2 py-1.5 max-md:flex-wrap`}>
                  <div
                    className="flex items-center justify-center"
                    // Enter di Pengambilan baris manual menambah baris manual baru; SearchableSelect baris itu lalu ikut fokus (autoFocus).
                    onKeyDown={(e) => {
                      if (b.manual && e.key === "Enter" && e.target instanceof HTMLInputElement) {
                        e.preventDefault();
                        setBaris((bs) => [...bs, barisManual()]);
                      }
                    }}
                  >
                    <button
                      type="button"
                      aria-label={`Kurangi ${nama}`}
                      disabled={!!peringatanJumlah(b.qty) || Number(b.qty) <= 1}
                      onClick={() =>
                        patchBaris(b.key, {
                          qty: String(
                            Math.max(Number(b.qty) - 1, 1),
                          ),
                        })
                      }
                      className={`p-1 text-gray-500 hover:text-gray-900 disabled:opacity-30 ${TOUCH_BTN}`}
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <JumlahPengambilanInput
                      value={b.qty}
                      aria-label={`Pengambilan ${nama}`}
                      warning={warning}
                      title={
                        b.itemId === null
                          ? undefined
                          : `Stok ${b.stock} ${b.unit}`
                      }
                      onValueChange={(qty) => patchBaris(b.key, { qty })}
                      className={`w-16 max-md:w-20 ${TOUCH_INPUT} border rounded-md py-1.5 px-2 text-center text-sm ${warning ? "border-red-400 bg-red-50" : "border-gray-300"}`}
                    />
                    <button
                      type="button"
                      aria-label={`Tambah ${nama}`}
                      disabled={!!peringatanJumlah(b.qty) || Number(b.qty) >= MAX_JUMLAH}
                      onClick={() =>
                        setBaris((bs) => tambahSatu(bs, b.key))
                      }
                      className={`p-1 text-gray-500 hover:text-gray-900 ${TOUCH_BTN}`}
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  {b.itemId !== null && (
                    <p
                      className={`mt-0.5 text-center text-xs max-md:w-full max-md:text-right ${lebihStok ? "text-red-600" : "text-gray-400"}`}
                    >
                      stok {b.stock}
                    </p>
                  )}
                </td>
                <td className={`${formCellClass} px-2 text-center max-md:flex max-md:justify-end max-md:border-0`}>
                  <button
                    type="button"
                    aria-label={`Hapus ${nama}`}
                    onClick={() =>
                      setBaris((bs) =>
                        bs.filter((x) => x.key !== b.key),
                      )
                    }
                    className={`text-gray-400 hover:text-red-600 ${TOUCH_BTN}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
