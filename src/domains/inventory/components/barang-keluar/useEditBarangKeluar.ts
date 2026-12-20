import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { updateOutbound } from "@/domains/inventory/api";
import type { OutboundRow } from "@/domains/inventory/types";
import type { useItemSearch } from "@/domains/inventory/use-item-search";
import { useSpkSearch } from "@/domains/ppic/use-spk-search";
import { ApiError } from "@/shared/lib/api-client";
import { cetakBarangKeluar, dataCetakDariTrx, muatSatuan } from "./cetak";
import { bisaEdit, catatanBaru, PESAN_TIDAK_BISA_EDIT, validasiEdit } from "./edit-rules";
import { detailItemTampil, notesTanpaDetail } from "./form-utils";
import type { EditForm, EditLineForm, EditTarget } from "./types";
import { useProdukSpk } from "./useProdukSpk";

type Props = {
  userId?: number;
  itemSearch: ReturnType<typeof useItemSearch>;
  reload: () => void;
  onSaved?: (id: number) => void;
  setActionError: (message: string) => void;
};

// Edit satu transaksi setelah disetujui superadmin: semua barang disimpan bersama agar izin hanya terpakai sekali.
export function useEditBarangKeluar({ userId, itemSearch, reload, setActionError, onSaved }: Props) {
  const [target, setTarget] = useState<EditTarget | null>(null);
  const [form, setForm] = useState<EditForm | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [peringatan, setPeringatan] = useState("");
  // Terpisah dari form tambah supaya dua form tidak saling mengunci.
  const submittingRef = useRef(false);

  const spk = useSpkSearch(target?.trx.recipientType === "INTERNAL" ? "" : form?.spk ?? "");
  // Transaksi SPK memilih Nama Item dari produk tracking SPK yang dipilih, kecuali bila detailnya gagal dimuat atau kosong.
  const pakaiSpk = !!target && target.trx.recipientType !== "INTERNAL";
  const detailSpk = useProdukSpk(pakaiSpk ? form?.spk ?? "" : "");
  const produkTracking = detailSpk.produk;
  const pakaiPilihanProduk =
    pakaiSpk && !!form?.spk.trim() && !detailSpk.gagal && !(!!detailSpk.data && produkTracking.length === 0);
  const pilihanProduk = detailSpk.pilihanProduk;
  const produkTerpilih = detailSpk.produkTerpilih(form?.trackingItemId);
  const clientOf = (noSpk: string) => spk.options.find((t) => t.noSpk === noSpk)?.client ?? "";
  // Client yang tampil di form, kosong bila belum diketahui.
  const clientTampil =
    target && form
      ? target.trx.recipientType === "INTERNAL"
        ? "Internal"
        : clientOf(form.spk) || (form.spk === target.trx.spk ? target.trx.clientName : "")
      : "";

  const open = (trx: OutboundRow, lineIndex: number) => {
    if (!trx.lines[lineIndex]) return;
    if (!bisaEdit(trx, userId)) {
      setPeringatan(PESAN_TIDAK_BISA_EDIT);
      return;
    }
    setTarget({ trx, lineIndex });
    setForm({
      tanggal: trx.date.slice(0, 10),
      spk: trx.spk,
      namaItem: trx.itemName,
      trackingItemId: trx.trackingItemId ?? undefined,
      pengambil: trx.lines[0]?.pic ?? "",
      // Satuan tidak ada di transaksi; dimuat saat cetak bila barangnya tidak dipilih ulang.
      lines: trx.lines.map((entry, asal) => ({
        asal,
        itemId: String(entry.itemId),
        picked: { name: entry.itemName, code: entry.itemCode },
        qty: String(entry.qty),
      })),
    });
    setError("");
  };

  const close = () => {
    setTarget(null);
    setForm(null);
  };

  const update = (patch: Partial<EditForm>) => setForm((prev) => (prev ? { ...prev, ...patch } : prev));
  const updateLine = (index: number, patch: Partial<EditLineForm>) =>
    setForm((prev) =>
      prev ? { ...prev, lines: prev.lines.map((line, i) => (i === index ? { ...line, ...patch } : line)) } : prev,
    );

  // SPK berganti: Nama Item dan produk tracking dikosongkan, pengguna harus memilih ulang.
  const pilihSpk = (noSpk: string) =>
    setForm((prev) => (prev && prev.spk !== noSpk ? { ...prev, spk: noSpk, namaItem: "", trackingItemId: undefined } : prev));
  const pilihProduk = (value: string) => {
    const produk = detailSpk.cariProduk(value);
    update({ trackingItemId: produk?.id, namaItem: produk?.name ?? "" });
  };

  // Baris dihapus dari form: stok barangnya kembali saat disimpan, karena server menghitung selisih per barang.
  const hapusLine = (index: number) =>
    setForm((prev) => (prev && prev.lines.length > 1 ? { ...prev, lines: prev.lines.filter((_, i) => i !== index) } : prev));

  const cetak = async (trx: OutboundRow, edited: EditForm) => {
    const unit = (line: EditLineForm) =>
      line.picked?.unit ?? itemSearch.items.find((item) => item.id === Number(line.itemId))?.unit;
    const units = await muatSatuan(edited.lines.filter((line) => !unit(line)).map((line) => Number(line.itemId)));
    await cetakBarangKeluar(
      dataCetakDariTrx({
        recipientType: trx.recipientType,
        tanggal: edited.tanggal,
        client:
          trx.recipientType === "INTERNAL"
            ? "Internal"
            : clientOf(edited.spk) || (edited.spk === trx.spk ? trx.clientName : "") || "-",
        spk: edited.spk,
        namaItem: edited.namaItem,
        detailItem: pakaiPilihanProduk
          ? produkTracking.find((p) => p.id === edited.trackingItemId)?.detail ?? undefined
          : edited.spk === trx.spk ? detailItemTampil(trx) : undefined,
        baris: edited.lines.map((line) => ({
          name: line.picked?.name ?? trx.lines[line.asal].itemName,
          code: line.picked?.code ?? trx.lines[line.asal].itemCode,
          unit: unit(line) ?? units.get(Number(line.itemId)) ?? "",
          qty: Number(line.qty),
          pic: edited.pengambil.trim(),
        })),
      }),
    );
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submittingRef.current) return;
    if (!target || !form) return;
    const submitter = (e.nativeEvent as SubmitEvent).submitter;
    const cetakSetelahSimpan = submitter instanceof HTMLButtonElement && submitter.value === "cetak";
    const { trx } = target;
    if (!bisaEdit(trx, userId)) {
      close();
      setPeringatan(PESAN_TIDAK_BISA_EDIT);
      return;
    }
    // Selagi daftar produk SPK masih dimuat, Nama Item tidak diwajibkan dipilih.
    const invalid = validasiEdit(form, { pilihProduk: pakaiPilihanProduk && !!detailSpk.data, produkAda: !!produkTerpilih });
    if (invalid) {
      setError(invalid);
      return;
    }

    submittingRef.current = true;
    setSaving(true);
    setError("");
    setActionError("");
    try {
      await updateOutbound(trx.id, {
        date: form.tanggal,
        spk: form.spk.trim(),
        itemName: form.namaItem.trim(),
        recipientType: trx.recipientType,
        // Produk tracking dikirim bila dipilih; server mengisi itemName dan itemDetail darinya.
        ...(form.trackingItemId !== undefined ? { trackingItemId: form.trackingItemId } : {}),
        // Detail Item lama dibuang dari notes hanya bila server mengisinya ulang dari produk tracking; tanpa itu notes dibiarkan.
        notes: catatanBaru(form.trackingItemId !== undefined ? notesTanpaDetail(trx.notes) : trx.notes, form.pengambil.trim()),
        lines: form.lines.map((line) => ({ itemId: Number(line.itemId), qty: Number(line.qty), pic: form.pengambil.trim() })),
      });
      close();
      reload();
      onSaved?.(trx.id);
      if (cetakSetelahSimpan) {
        try {
          await cetak(trx, form);
        } catch (err) {
          setActionError(`Perubahan sudah tersimpan, tetapi dialog cetak gagal dibuka. ${err instanceof Error ? err.message : ""}`);
        }
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal menyimpan perubahan barang keluar.");
    } finally {
      submittingRef.current = false;
      setSaving(false);
    }
  };

  return {
    target, form, saving, error, peringatan, setPeringatan, spk, clientTampil, open, close, update, updateLine, hapusLine, submit,
    pilihSpk, pakaiPilihanProduk, pilihanProduk, produkTerpilih, pilihProduk,
    detailMemuat: detailSpk.memuat, detailGagal: detailSpk.gagal,
  };
}
