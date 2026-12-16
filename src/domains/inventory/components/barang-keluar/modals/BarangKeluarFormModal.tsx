import { useEffect, useState } from "react";
import type { ComponentProps, FormEvent, ReactNode } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, ArrowLeft, Printer, Trash2, X } from "lucide-react";
import type { useItemSearch } from "@/domains/inventory/use-item-search";
import type { TrackingSpkProduct } from "@/domains/ppic/types";
import SearchableSelect from "@/shared/components/SearchableSelect";
import { detailProdukClass, fieldClass, labelClass, orangeButtonClass, rowClass, rowLabelClass, selectClass } from "../styles";
import type { useEditBarangKeluar } from "../useEditBarangKeluar";
import type { useFormBarangKeluar } from "../useFormBarangKeluar";
import { formatNamaPengambil } from "../form-utils";
import BarisBarangKeluarTable from "./BarisBarangKeluarTable";
import JumlahPengambilanInput from "./JumlahPengambilanInput";
import PanelScan from "./PanelScan";

type ItemSearch = ReturnType<typeof useItemSearch>;
type TambahProps = {
  f: ReturnType<typeof useFormBarangKeluar>;
  itemSearch: ItemSearch;
  onBack: () => void;
  requestMode?: boolean;
};
type EditProps = {
  edit: ReturnType<typeof useEditBarangKeluar>;
  itemSearch: ItemSearch;
};

// Form tambah (SPK, stok/internal, atau permintaan produksi) dan form edit transaksi yang disetujui.
// Kerangka modal, pilihan Nama Item, dan tabel barang dipakai bersama; isi tiap mode ada di bawah.
export default function BarangKeluarFormModal(props: ({ mode: "create" } & TambahProps) | ({ mode: "edit" } & EditProps)) {
  return props.mode === "create" ? (
    <TambahBody f={props.f} itemSearch={props.itemSearch} onBack={props.onBack} requestMode={props.requestMode} />
  ) : (
    <EditBody edit={props.edit} itemSearch={props.itemSearch} />
  );
}

// Jam berdetik hanya selama form terbuka, dan hanya komponen ini yang digambar ulang.
function WaktuSekarang() {
  const [waktu, setWaktu] = useState("");
  useEffect(() => {
    const update = () =>
      setWaktu(new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="text-xs">
      Waktu Sekarang :
      <span className="font-mono font-semibold text-gray-800 ml-1 ">{waktu}</span>
    </div>
  );
}

// Kerangka modal: overlay, form, tombol tutup, dan tiga bagian (atas tetap, tengah yang digulir, bawah tetap).
function Kerangka({
  requestMode = false,
  ariaLabel,
  onSubmit,
  onClose,
  closeLabel,
  saving,
  atas,
  tengah,
  bawah,
}: {
  requestMode?: boolean;
  ariaLabel?: string;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
  closeLabel: string;
  saving: boolean;
  atas: ReactNode;
  tengah: ReactNode;
  bawah: ReactNode;
}) {
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-md transition-opacity duration-300 p-4">
      <form
        role={requestMode ? "dialog" : undefined}
        aria-modal={requestMode ? true : undefined}
        aria-label={ariaLabel}
        onSubmit={onSubmit}
        noValidate
        className="relative flex w-[90vw] max-w-7xl max-h-[90vh] flex-col overflow-hidden bg-white rounded-xl shadow-2xl animate-in zoom-in-95 duration-200"
      >
        <fieldset disabled={saving} className="flex min-h-0 flex-1 flex-col min-w-0 border-0 p-0 m-0">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label={closeLabel}
            className="absolute top-5 right-5 w-8 h-8 flex items-center justify-center rounded-full bg-gray-50 text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition-colors"
          >
            <X className="h-4 w-4" strokeWidth={2.5} />
          </button>

          {/* Bagian atas tetap: judul, isian, dan tombol scan. Hanya tabel barang yang digulir. */}
          <div className="shrink-0 px-6 pt-6 sm:px-8 sm:pt-8">{atas}</div>

          {/* Tabel barang: satu-satunya bagian yang digulir, dengan header tabel tetap di atas. */}
          <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-4 sm:px-8">{tengah}</div>

          {/* Footer tetap di bawah modal. */}
          <div className="shrink-0 border-t border-gray-200 px-6 py-4 sm:px-8">{bawah}</div>
        </fieldset>
      </form>
    </div>,
    document.body,
  );
}

// Pilihan Nama Item dari produk tracking SPK, dengan detail produk yang dipilih di bawahnya.
function PilihNamaItemSpk({
  value,
  onChange,
  options,
  emptyText,
  produk,
  className,
  children,
}: {
  value: string;
  onChange: (value: string) => void;
  options: ComponentProps<typeof SearchableSelect>["options"];
  emptyText: string;
  produk: TrackingSpkProduct | undefined;
  className: string;
  children?: ReactNode;
}) {
  return (
    <>
      <SearchableSelect
        value={value}
        onChange={onChange}
        options={options}
        placeholder="Pilih Item"
        emptyText={emptyText}
        aria-label="Nama Item"
        className={className}
      />
      {produk && (
        <p title={produk.detail ?? undefined} className={detailProdukClass}>
          {produk.detail ?? "-"}
        </p>
      )}
      {children}
    </>
  );
}

function TambahBody({ f, itemSearch, onBack, requestMode = false }: TambahProps) {
  const { form, modeKeluar, saving, modalError, scan } = f;
  const pengambilOk = form.namaPengambil.trim() !== "";

  return (
    <Kerangka
      requestMode={requestMode}
      ariaLabel={requestMode ? `Form Permintaan Barang ${modeKeluar === "stok" ? "Stok / Internal" : "SPK"}` : undefined}
      onSubmit={f.bukaPreview}
      onClose={f.close}
      closeLabel="Tutup form"
      saving={saving}
      atas={
        <>
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 mb-5 pr-10">
            <div className="flex min-w-0 items-center gap-3">
              <button type="button" onClick={onBack} disabled={saving}
                aria-label={requestMode ? "Kembali ke pilihan jenis permintaan barang" : "Kembali ke pilihan jenis barang keluar"} title="Kembali"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-orange-50 hover:text-orange-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 disabled:opacity-50">
                <ArrowLeft aria-hidden="true" className="h-5 w-5" />
              </button>
              <h2 className="text-[18px] font-extrabold text-black tracking-wide uppercase">
                Form {requestMode ? "Permintaan Barang" : "Barang Keluar"} {modeKeluar === "stok" ? "Stok / Internal" : "SPK"}
              </h2>
            </div>

            <p className="px-4 py-2 border border-gray-300 rounded-lg bg-gray-50 text-sm text-gray-800">
              <span className="font-medium">No. Transaksi :</span>{" "}
            </p>
          </div>

          {/* Nama Pengambil, Client, SPK, Tanggal dalam satu baris lebar; Nama Item di baris penuh di bawahnya (bergantung pada SPK). */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-4">
            <div className="min-w-0">
              <label htmlFor="form-bk-pengambil" className={labelClass}>
                Nama Pengambil
              </label>
              <input
                id="form-bk-pengambil"
                type="text"
                value={form.namaPengambil}
                maxLength={191}
                autoCapitalize="words"
                onChange={(e) => {
                  const input = e.currentTarget;
                  const { selectionStart, selectionEnd } = input;
                  f.patchForm({ namaPengambil: formatNamaPengambil(input.value) });
                  queueMicrotask(() => input.setSelectionRange(selectionStart, selectionEnd));
                }}
                placeholder="Isi nama pengambil"
                className={fieldClass}
              />
            </div>
            {modeKeluar === "stok" ? (
              <div className="min-w-0">
                <label htmlFor="form-bk-stock-id" className={labelClass}>
                  ID Stok / Internal
                </label>
                <input
                  id="form-bk-stock-id"
                  type="text"
                  value={form.stockId}
                  maxLength={100}
                  onChange={(e) => f.patchForm({ stockId: e.target.value })}
                  placeholder="Isi ID stok atau internal"
                  className={fieldClass}
                />
              </div>
            ) : (
              <div className="min-w-0">
                <span className={labelClass}>Client</span>
                <SearchableSelect
                  value={form.client}
                  onChange={f.pilihClient}
                  onSearch={f.clientSearch.onSearch}
                  options={f.clientPilihan}
                  placeholder="Pilih client"
                  aria-label="Client"
                  className={selectClass}
                />
              </div>
            )}
            {modeKeluar === "spk" && (
              <div className="min-w-0">
                <span className={labelClass}>SPK</span>
                <SearchableSelect
                  value={form.spk}
                  onChange={f.pilihSpk}
                  onSearch={f.spkSearch.onSearch}
                  options={f.spkPilihan}
                  placeholder="Pilih SPK"
                  emptyText={form.client ? "Tidak ada SPK untuk client ini" : "Pilih SPK"}
                  aria-label="SPK"
                  className={selectClass}
                />
              </div>
            )}
            <div className="min-w-0">
              <label htmlFor="form-bk-tanggal" className={labelClass}>
                Tanggal
              </label>
              <input
                id="form-bk-tanggal"
                type="date"
                value={form.tanggal}
                onChange={(e) => f.patchForm({ tanggal: e.target.value })}
                className={fieldClass}
              />
            </div>
            <div className={`${rowClass} col-span-full`}>
              <label
                htmlFor={modeKeluar === "stok" ? "form-bk-nama-item" : undefined}
                className={rowLabelClass}
              >
                Nama Item
              </label>
              <div className="min-w-0">
                {modeKeluar === "stok" ? (
                  <input
                    id="form-bk-nama-item"
                    type="text"
                    value={form.namaItem}
                    maxLength={191}
                    onChange={(e) => f.patchForm({ namaItem: e.target.value })}
                    placeholder="Isi nama item"
                    className={fieldClass}
                  />
                ) : (
                  <PilihNamaItemSpk
                    value={form.trackingItemId !== undefined ? String(form.trackingItemId) : ""}
                    onChange={f.pilihProduk}
                    options={f.pilihanProduk}
                    emptyText={
                      !form.spk
                        ? "Pilih SPK dulu"
                        : f.detailMemuat
                          ? "Memuat item..."
                          : "Tidak ada item pada SPK ini"
                    }
                    produk={f.produkTerpilih}
                    className={selectClass}
                  >
                    {f.detailMemuat && <p className="mt-1 text-xs text-gray-400">Memuat produk...</p>}
                    {f.detailGagal && (
                      <p className="mt-1 text-xs text-red-600">
                        Gagal memuat produk dari tracking. Pilih SPK lagi.
                      </p>
                    )}
                  </PilihNamaItemSpk>
                )}
              </div>
            </div>
          </div>

          <div className="mt-5">
            <PanelScan scan={scan} baris={form.baris} pengambilOk={pengambilOk} onTambahManual={f.tambahManual} manualOnly={requestMode} />
          </div>
        </>
      }
      tengah={
        <BarisBarangKeluarTable
          baris={form.baris}
          flashItemId={scan.flash?.itemId}
          itemSearch={itemSearch}
          pilihanMaterial={f.pilihanMaterial}
          onPilihMaterial={f.pilihMaterial}
          patchBaris={f.patchBaris}
          setBaris={f.setBaris}
          manualOnly={requestMode}
        />
      }
      bawah={
        <>
          {(modalError || itemSearch.error) && (
            <p
              role="alert"
              className="mb-3 p-3 bg-red-50 text-red-600 text-sm rounded-lg"
            >
              {modalError || itemSearch.error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4">
            <WaktuSekarang />
            <div className="ml-auto flex flex-wrap items-center gap-3">
              <button
                type="submit"
                name="aksi"
                value="simpan"
                disabled={
                  saving || scan.pendingScans > 0
                }
                className="px-5 py-2.5 text-[#FF8A00] bg-white border-2 border-[#FF8A00] hover:bg-orange-50 font-semibold rounded-xl transition-colors text-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saving ? "Menyimpan..." : "Simpan"}
              </button>
              <button
                type="submit"
                name="aksi"
                value="cetak"
                disabled={
                  saving || scan.pendingScans > 0
                }
                className={orangeButtonClass}
              >
                <Printer className="w-4 h-4" />
                Simpan + Cetak
              </button>
            </div>
          </div>
        </>
      }
    />
  );
}

function EditBody({ edit, itemSearch }: EditProps) {
  const { target: editTarget, form: editForm, saving: editSaving, error: editError, spk: spkEdit } = edit;
  const { items, onSearch: searchItems, pending: itemPending, error: itemError } = itemSearch;
  if (!editTarget || !editForm) return null;

  return (
    <Kerangka
      onSubmit={edit.submit}
      onClose={edit.close}
      closeLabel="Tutup form edit"
      saving={editSaving}
      atas={
        <>
          <h2 className="text-[18px] font-extrabold text-black tracking-wide uppercase mb-2">
            Edit Barang Keluar
          </h2>
          <p className="text-sm text-gray-500 mb-6">
            No. Transaksi{" "}
            <span className="font-semibold text-gray-800">
              {editTarget.trx.id}
            </span>{" "}
            · Disetujui superadmin untuk satu kali penyimpanan. Periksa seluruh barang sebelum menyimpan.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label htmlFor="edit-bk-pengambil" className={labelClass}>
                Nama Pengambil
              </label>
              <input
                id="edit-bk-pengambil"
                type="text"
                value={editForm.pengambil}
                maxLength={191}
                onChange={(e) => edit.update({ pengambil: formatNamaPengambil(e.target.value) })}
                className={fieldClass}
              />
            </div>
            <div>
              <label htmlFor="edit-bk-tanggal" className={labelClass}>
                Tanggal
              </label>
              <input
                id="edit-bk-tanggal"
                type="date"
                value={editForm.tanggal}
                onChange={(e) => edit.update({ tanggal: e.target.value })}
                className={fieldClass}
              />
            </div>
            <div>
              <label htmlFor="edit-bk-client" className={labelClass}>
                Nama Client
              </label>
              <input
                id="edit-bk-client"
                type="text"
                readOnly
                value={
                  edit.clientTampil
                }
                className={fieldClass}
              />
            </div>
            <div>
              {editTarget.trx.recipientType === "INTERNAL" ? (
                <>
                  <label htmlFor="edit-bk-internal-id" className={labelClass}>
                    ID Stok / Internal
                  </label>
                  <input
                    id="edit-bk-internal-id"
                    type="text"
                    maxLength={100}
                    value={editForm.spk}
                    onChange={(e) => edit.update({ spk: e.target.value })}
                    className={fieldClass}
                  />
                </>
              ) : (
                <>
                  <span className={labelClass}>SPK</span>
                  <SearchableSelect
                    value={editForm.spk}
                    onChange={edit.pilihSpk}
                    onSearch={spkEdit.onSearch}
                    options={spkEdit.options.map((entry) => ({ value: entry.noSpk, label: entry.noSpk }))}
                    placeholder="Pilih SPK"
                    aria-label="SPK"
                    className={fieldClass}
                  />
                </>
              )}
            </div>
            <div className="col-span-full">
              {edit.pakaiPilihanProduk ? (
                <>
                  <span className={labelClass}>Nama Item</span>
                  <PilihNamaItemSpk
                    value={editForm.trackingItemId !== undefined ? String(editForm.trackingItemId) : ""}
                    onChange={edit.pilihProduk}
                    options={edit.pilihanProduk}
                    emptyText={edit.detailMemuat ? "Memuat item..." : "Tidak ada item pada SPK ini"}
                    produk={edit.produkTerpilih}
                    className={fieldClass}
                  >
                    {editForm.trackingItemId === undefined && (
                      <p className="mt-1 text-xs text-gray-500">Nama lama: {editTarget.trx.itemName}</p>
                    )}
                  </PilihNamaItemSpk>
                </>
              ) : (
                <>
                  <label htmlFor="edit-bk-item" className={labelClass}>
                    Nama Item/Projek
                  </label>
                  <input
                    id="edit-bk-item"
                    type="text"
                    value={editForm.namaItem}
                    maxLength={191}
                    onChange={(e) => edit.update({ namaItem: e.target.value })}
                    className={fieldClass}
                  />
                  {edit.detailGagal && (
                    <p className="mt-1 text-xs text-red-600">Gagal memuat produk dari tracking. Nama Item diisi manual.</p>
                  )}
                </>
              )}
            </div>
          </div>
        </>
      }
      tengah={
        <div className="mt-5 space-y-4">
          {editForm.lines.map((line, index) => {
            const utama = line.asal === editTarget.lineIndex;
            const nama = editTarget.trx.lines[line.asal].itemName;
            return (
              <div
                key={line.asal}
                className="relative grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-gray-100 p-3"
              >
                {editForm.lines.length > 1 && (
                  <button
                    type="button"
                    onClick={() => edit.hapusLine(index)}
                    aria-label={`Hapus barang ${index + 1}`}
                    title="Hapus barang dari transaksi, stoknya dikembalikan saat disimpan"
                    className="absolute -top-3 right-3 flex items-center gap-1 rounded-full border border-red-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3 w-3" /> Hapus
                  </button>
                )}
                <div>
                  <span className={labelClass}>Nama Barang {index + 1}</span>
                  <SearchableSelect
                    value={line.itemId}
                    onChange={(itemId) => {
                      const item = items.find((entry) => String(entry.id) === itemId);
                      edit.updateLine(index, {
                        itemId,
                        picked: item ? { name: item.name, code: item.code, unit: item.unit } : undefined,
                      });
                    }}
                    onSearch={searchItems}
                    pending={itemPending}
                    options={[
                      ...(!items.some((item) => String(item.id) === line.itemId)
                        ? [{ value: line.itemId, label: line.picked?.name ?? nama }]
                        : []),
                      ...items.map((item) => ({ value: String(item.id), label: item.name })),
                    ]}
                    placeholder="Pilih barang"
                    aria-label={utama ? "Nama Barang" : `Nama Barang ${index + 1}`}
                    className={`${fieldClass} cursor-pointer`}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor={`edit-bk-kode-${index}`} className={labelClass}>
                      Kode Barang
                    </label>
                    <input
                      id={`edit-bk-kode-${index}`}
                      readOnly
                      value={line.picked?.code ?? "-"}
                      className={`${fieldClass} bg-gray-50 font-mono text-xs`}
                    />
                  </div>
                  <div>
                    <label htmlFor={`edit-bk-jumlah-${index}`} className={labelClass}>
                      {utama ? "Jumlah" : `Jumlah Barang ${index + 1}`}
                    </label>
                    <JumlahPengambilanInput
                      id={`edit-bk-jumlah-${index}`}
                      value={line.qty}
                      onValueChange={(qty) => edit.updateLine(index, { qty })}
                      className={`${fieldClass} text-right`}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      }
      bawah={
        <>
          {editTarget.trx.lines.length > 1 && (
            <div className="flex items-start gap-2 mt-5 px-4 py-2 bg-yellow-100 rounded-xl text-gray-800">
              <AlertCircle
                className="w-4 h-4 mt-0.5 shrink-0"
                strokeWidth={2.2}
              />
              <span className="text-sm">
                Tanggal, SPK, nama client, dan nama item/projek berlaku
                untuk semua barang di transaksi {editTarget.trx.id}. Barang yang dihapus dikembalikan ke stok saat disimpan.
              </span>
            </div>
          )}

          {(editError || itemError) && (
            <p
              role="alert"
              className="mt-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg"
            >
              {editError || itemError}
            </p>
          )}

          <div className="flex justify-end items-center gap-3">
            <button
              type="button"
              onClick={edit.close}
              className="px-5 py-2.5 text-gray-600 bg-gray-100 hover:bg-gray-200 font-semibold rounded-xl transition-colors text-sm"
              disabled={editSaving}
            >
              Batal
            </button>

            <button
              type="submit"
              name="aksi"
              value="simpan"
              className="px-5 py-2.5 text-[#FF8A00] bg-white border-2 border-[#FF8A00] hover:bg-orange-50 font-semibold rounded-xl transition-colors text-sm disabled:opacity-50 flex items-center justify-center min-w-[100px]"
              disabled={editSaving}
            >
              {editSaving ? "Menyimpan..." : "Simpan"}
            </button>

            <button
              type="submit"
              name="aksi"
              value="cetak"
              className="px-5 py-2.5 bg-[#FF8A00] text-white font-semibold rounded-xl hover:bg-orange-600 shadow-sm shadow-orange-500/20 transition-all text-sm disabled:opacity-50 flex items-center justify-center min-w-[140px]"
              disabled={editSaving}
            >
              Simpan + Cetak
            </button>
          </div>
        </>
      }
    />
  );
}
