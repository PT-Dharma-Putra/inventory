"use client";

import { Button, buttonVariants } from '@/components/ui/button';
import { useRef, useState } from 'react';
import { useDirty, useUnsavedChanges } from '@/shared/hooks/useUnsavedChanges';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCan } from '@/domains/auth/user-context';
import { formatAngka, formatRupiah } from '@/domains/ppic/data/dokubah';
import DatePicker from '@/shared/components/DatePicker';
import { FIELD_GRID, FORM_ERROR, FORM_FOOTER, LABEL, LINE_INPUT, LINE_TABLE, LINE_TD, LINE_TH, LINE_THEAD, LINE_WRAP } from '@/shared/components/form-styles';
import { cn } from '@/lib/utils';
import StatusBadge from '@/shared/components/StatusBadge';
import { DetailCard } from '@/shared/components/DetailFields';
import { PO_STATUS_LABEL, STATUS_TONE } from './POBarang';
import { useApiData } from '@/shared/lib/use-api-data';
import { INTEGER_INPUT, decimalOnly, digitsOnly, parsePpn } from '@/shared/lib/input';
import { getPurchaseOrder, submitPurchaseOrder, updatePurchaseOrder } from '../api';
import { detailPoPath, po_barang_path, purchaseOrderSpk } from '../data/pembelian';
import { purchaseOrderTotals } from '../po-totals';
import type { PurchaseOrder, PurchaseOrderLineInput, Supplier } from '../types';
import { PurchaseOrderParties, PurchaseOrderTotalsSection } from './PurchaseOrderSections';
import PageTitle from '@/shared/components/PageTitle';

const cellInputClass = `${LINE_INPUT} min-w-28`;
type DraftLine = { lineIndex?: number; noSpk?: string | null; kodeBarang: string; namaBarang: string; satuan: string; jumlah: string; hargaSatuan: string; diskon: string };

// Baris dari pemetaan permintaan (lineIndex terisi): nama, satuan, dan jumlah tidak diubah di sini.
const fromMapping = (line: DraftLine) => line.lineIndex !== undefined;

const statusTone = (status: PurchaseOrder['status']) => STATUS_TONE[status] ?? 'gray';

export default function EditPOBarang() {
  const { id } = useParams<{ id: string }>();
  const canView = useCan('purchase-order.view');
  const canUpdate = useCan('purchase-order.update');
  const allowed = canView && canUpdate;
  const { data: po, loading, error } = useApiData(() => allowed ? getPurchaseOrder(id) : Promise.resolve(null), `edit-po|${id}|${allowed}`, 'Gagal memuat PO untuk diedit.');
  return (
    <div className="pb-10">
      <PageTitle title="Edit PO barang" back={{ href: po_barang_path, label: 'Kembali ke PO Barang' }} />
      {!allowed ? <p role="alert">Anda tidak memiliki izin untuk mengedit PO.</p>
        : loading ? <p role="status">Memuat data PO...</p>
        : error || !po ? <p role="alert" className="text-red-600">{error || 'PO tidak ditemukan.'}</p>
        : po.status !== 'DRAFT' ? <p role="alert">PO yang sudah disubmit atau dibatalkan tidak dapat diedit.</p>
        : <FormEditPO key={po.id} po={po} />}
    </div>
  );
}

function FormEditPO({ po }: { po: PurchaseOrder }) {
  const [tanggal, setTanggal] = useState(po.tanggalPo.slice(0, 10));
  // Supplier is fixed on a PO; the backend PUT rejects supplierId, so it is display only.
  const supplier: Supplier = { id: po.supplierId, code: '', name: po.supplierName, address: po.supplierAddress ?? '', phone: po.supplierPhone ?? '', bank: po.supplierBank ?? '', npwp: po.supplierNpwp ?? '', pajak: 'NON_PKP' };
  const [pic, setPic] = useState(po.picSupplier);
  // SPK berasal dari baris permintaan yang disalin backend; bukan field PO yang bisa diedit.
  const noSpk = purchaseOrderSpk(po.barang);
  const [lines, setLines] = useState<DraftLine[]>(() => po.barang.map((line) => ({
    lineIndex: line.lineIndex ?? undefined,
    noSpk: line.noSpk ?? null,
    kodeBarang: line.kodeBarang,
    namaBarang: line.namaBarang,
    satuan: line.satuan,
    jumlah: String(line.jumlah),
    hargaSatuan: String(line.hargaSatuan),
    diskon: String(line.diskon),
  })));
  const [selected, setSelected] = useState<Record<number, boolean>>({});
  const [ppn, setPpn] = useState(String(po.persenPpn));
  const [jasa, setJasa] = useState(String(po.jasa));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);
  const [saved, setSaved] = useState<PurchaseOrder | null>(null);
  const { dirty, markSaved } = useDirty({ tanggal, pic, lines, ppn, jasa });
  useUnsavedChanges(dirty);
  const [submittingPo, setSubmittingPo] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const numericLines: PurchaseOrderLineInput[] = lines.map((line) => ({
    lineIndex: line.lineIndex,
    kodeBarang: line.kodeBarang,
    namaBarang: line.namaBarang,
    satuan: line.satuan,
    jumlah: Number(line.jumlah),
    hargaSatuan: Number(line.hargaSatuan),
    diskon: Number(line.diskon),
  }));
  const chosenLines = lines.filter((_, index) => selected[index] ?? true);
  const orderLines = numericLines.filter((_, index) => selected[index] ?? true);
  const totals = purchaseOrderTotals(orderLines, parsePpn(ppn), Number(jasa));
  const patchLine = (index: number, key: keyof DraftLine, value: string) => setLines((prev) => prev.map((line, i) => i === index ? { ...line, [key]: value } : line));

  const save = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting.current) return;
    if (!tanggal || !pic.trim()) { setError('Tanggal PO dan PIC supplier wajib diisi.'); return; }
    if (!chosenLines.length) { setError('Pilih minimal satu barang untuk PO ini.'); return; }
    if (chosenLines.some((line) => !line.kodeBarang.trim() || !line.namaBarang.trim() || !line.satuan.trim() || line.hargaSatuan.trim() === '')) { setError('Kode, nama, satuan, dan harga setiap barang wajib diisi.'); return; }
    if (orderLines.some((line) => !Number.isInteger(line.jumlah) || line.jumlah < 1 || line.jumlah > 1_000_000 || !Number.isInteger(line.hargaSatuan) || line.hargaSatuan < 0 || line.hargaSatuan > 2_000_000_000 || !Number.isInteger(line.diskon) || line.diskon < 0 || line.diskon > line.jumlah * line.hargaSatuan)) { setError('Periksa jumlah (1–1.000.000), harga (maksimal 2.000.000.000), dan diskon setiap barang. Diskon tidak boleh melebihi nilai barang.'); return; }
    const persenPpn = parsePpn(ppn);
    if (!Number.isFinite(persenPpn) || persenPpn < 0 || persenPpn > 100 || !Number.isInteger(Number(jasa)) || Number(jasa) < 0 || Number(jasa) > 2_000_000_000) { setError('PPN harus antara 0–100 persen dan jasa harus bilangan bulat antara 0–2.000.000.000.'); return; }
    submitting.current = true;
    setSaving(true);
    setError('');
    try {
      const updated = await updatePurchaseOrder(po.id, { tanggalPo: tanggal, picSupplier: pic.trim(), barang: orderLines.map((line) => ({ ...line, kodeBarang: line.kodeBarang.trim(), namaBarang: line.namaBarang.trim(), satuan: line.satuan.trim() })), persenPpn, jasa: Number(jasa) });
      setSaved(updated);
      markSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan perubahan PO.');
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  };

  const submitPo = async () => {
    if (!saved || submittingPo) return;
    setSubmittingPo(true);
    setSubmitError('');
    try {
      const submitted = await submitPurchaseOrder(saved.id);
      setSaved(submitted);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal submit PO.');
    } finally {
      setSubmittingPo(false);
    }
  };

  if (saved) return <div className="rounded-2xl border border-green-100 bg-white p-6">
    <p role="status" className="font-semibold text-green-700">Perubahan PO {saved.nomorPo} berhasil disimpan.</p>
    <p className="mt-2 flex items-center gap-2 text-sm">Status: <StatusBadge tone={statusTone(saved.status)}>{PO_STATUS_LABEL[saved.status] ?? saved.status}</StatusBadge></p>
    <p className="mt-2 text-sm">Supplier: {saved.supplierName} · Total: {formatRupiah(saved.grandTotal)}</p>
    {saved.status === 'DRAFT' && <p className="mt-3 text-sm text-amber-700">Submit PO untuk membekukan harga dan mengizinkan penerimaan barang.</p>}
    {submitError && <p role="alert" className="mt-3 text-sm text-red-600">{submitError}</p>}
    <div className="mt-4 flex flex-wrap gap-3">
      <Link href={detailPoPath(saved.id)} className={buttonVariants()}>Lihat Detail PO</Link>
      {saved.status === 'DRAFT' && <Button type="button" variant="outline" onClick={() => void submitPo()} disabled={submittingPo} className="border-primary text-primary">{submittingPo ? 'Mengirim...' : 'Submit PO'}</Button>}
    </div>
  </div>;

  return (
    <form aria-label={`Edit ${po.nomorPo}`} onSubmit={save} noValidate>
      <fieldset disabled={saving} className="min-w-0 space-y-4 border-0 p-0 m-0">
        <DetailCard items={[['Nomor PO', po.nomorPo], ['Status', <StatusBadge key="s" tone={statusTone(po.status)}>{PO_STATUS_LABEL[po.status] ?? po.status}</StatusBadge>], ['No SPK', noSpk || '-'], ['Supplier', po.supplierName]]} />
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <div className={FIELD_GRID}>
            <div>
              <label htmlFor="edit-po-tanggal" className={LABEL}>Tanggal PO</label>
              <DatePicker id="edit-po-tanggal" value={tanggal} onChange={setTanggal} className="h-10 w-full justify-start" />
            </div>
          </div>
        </div>
        <PurchaseOrderParties
          supplier={supplier}
          supplierControl={<input type="text" readOnly aria-label="Data Supplier" value={supplier.name} className={`${cellInputClass} cursor-default`} />}
          pic={pic}
          onPicChange={setPic}
          picLabel="PIC / Telp Supplier"
          projectLabel="No SPK"
          project={noSpk || '-'}
        />
        <div>
        <h3 className="text-sm font-semibold text-gray-900">Daftar / Spesifikasi Barang yang Dipesan</h3>
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start lg:gap-6">
        <div className="min-w-0">
        <div className={LINE_WRAP}>
          <table aria-label="Daftar barang PO" className={`${LINE_TABLE} whitespace-nowrap`}>
            <thead className={LINE_THEAD}><tr>{['Pilih', 'No.', 'Kode Barang', 'Nama Item / Barang', 'Satuan', 'No SPK', 'Jumlah', 'Harga / Sat (Rp)', 'Diskon (Rp)', 'Total Harga (Rp)'].map((title) => <th scope="col" key={title} className={cn(LINE_TH, 'text-center', title === 'Pilih' && 'w-24', title === 'No.' && 'w-12')}>{title}</th>)}</tr></thead>
            <tbody className="text-gray-800">{lines.map((line, index) => <tr key={index} className={(selected[index] ?? true) ? '' : 'opacity-50'}>
              <td className={`${LINE_TD} text-center`}><input type="checkbox" aria-label={`Pilih baris ${index + 1}`} checked={selected[index] ?? true} onChange={() => setSelected((prev) => ({ ...prev, [index]: !(prev[index] ?? true) }))} /></td>
              <td className={`${LINE_TD} text-center`}>{index + 1}.</td>
              {(['kodeBarang', 'namaBarang', 'satuan'] as const).map((key) => <td className={LINE_TD} key={key}>{key !== 'kodeBarang' && fromMapping(line) ? line[key] : <input type="text" aria-label={`${key === 'kodeBarang' ? 'Kode barang' : key === 'namaBarang' ? 'Nama barang' : 'Satuan'} baris ${index + 1}`} value={line[key]} maxLength={key === 'satuan' ? 50 : 191} onChange={(event) => patchLine(index, key, event.target.value)} className={cellInputClass} />}</td>)}
              <td className={`${LINE_TD} whitespace-nowrap`}>{line.noSpk || '-'}</td>
              {(['jumlah', 'hargaSatuan', 'diskon'] as const).map((key) => <td className={key === 'jumlah' && fromMapping(line) ? `${LINE_TD} text-right` : LINE_TD} key={key}>{key === 'jumlah' && fromMapping(line) ? formatAngka(Number(line.jumlah)) : <input {...INTEGER_INPUT} aria-label={`${key === 'jumlah' ? 'Jumlah' : key === 'hargaSatuan' ? 'Harga satuan' : 'Diskon'} baris ${index + 1}`} value={line[key]} maxLength={key === 'jumlah' ? 7 : 10} onChange={(event) => patchLine(index, key, digitsOnly(event.target.value))} className={`${cellInputClass} text-right`} />}</td>)}
              <td className={`${LINE_TD} text-right font-semibold`}>{formatAngka(numericLines[index].jumlah * numericLines[index].hargaSatuan - numericLines[index].diskon)}</td>
            </tr>)}</tbody>
          </table>
        </div>
        </div>
        <div className="mt-4">
        <PurchaseOrderTotalsSection
          totals={totals}
          ppn={ppn}
          onPpnChange={(value) => setPpn(decimalOnly(value.replace(',', '.')))}
          ppnLabel="PPN (%)"
          jasa={jasa}
          onJasaChange={(value) => setJasa(digitsOnly(value))}
          jasaMaxLength={10}
        />
        </div>
        </div>
        </div>
        {error && <p role="alert" className={FORM_ERROR}>{error}</p>}
        <div className={FORM_FOOTER}>
          <Link href={po_barang_path} aria-disabled={saving} onClick={(event) => { if (saving) event.preventDefault(); }} className={buttonVariants({ variant: 'outline' })}>Batal</Link>
          <Button type="submit" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan Perubahan'}</Button>
        </div>
      </fieldset>
    </form>
  );
}
