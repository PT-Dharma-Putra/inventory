"use client";

import { useRef, useState } from 'react';
import { useDirty, useUnsavedChanges } from '@/shared/hooks/useUnsavedChanges';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Save } from 'lucide-react';
import {
  createStockReconciliation,
  getStockReconciliation,
  getStockReconciliationSuggestions,
  updateStockReconciliation,
} from '@/domains/inventory/api';
import type { StockReconciliationDetail, StockReconciliationLine } from '@/domains/inventory/types';
import { ApiError } from '@/shared/lib/api-client';
import { useApiData } from '@/shared/lib/use-api-data';
import { PHYSICAL_QTY_INPUT, decimalOnlyMax, physicalQtyValid } from '@/shared/lib/input';
import ScrollableTable, { STICKY_HEAD_CLASS } from '@/shared/components/ScrollableTable';
import { KategoriBadge } from '@/domains/inventory/components/data-barang/DataBarangTable';
import { Button } from '@/components/ui/button';
import SelectField from '@/shared/components/SelectField';
import { FIELD_GRID, FORM_ERROR, FORM_FOOTER, INPUT, LABEL } from '@/shared/components/form-styles';
import { cn } from '@/lib/utils';
import { TABLE, TD, TD_EMPTY, THEAD, TR } from '@/shared/components/table-styles';
import PageTitle from '@/shared/components/PageTitle';

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const fmt = (value: number | null | undefined) => value == null ? '-' : value.toLocaleString('id-ID');
const toNum = (value: string) => Number(value.replace(',', '.'));
type Row = StockReconciliationLine & { jumlah: string; keterangan: string };
const fromLine = (line: StockReconciliationLine): Row => ({
  ...line,
  jumlah: line.physicalQty == null ? '' : String(line.physicalQty).replace('.', ','),
  keterangan: line.note ?? '',
});

export default function PemutihanStokForm() {
  const { id } = useParams<{ id?: string }>();
  const { data, loading, error } = useApiData(
    () => id ? getStockReconciliation(id) : Promise.resolve(null),
    `stock-reconciliation-form:${id ?? 'new'}`,
    'Gagal memuat draft pemutihan.',
  );
  if (loading) return <p role="status" className="p-6 text-sm text-gray-500">Memuat data pemutihan...</p>;
  if (error) return <p role="alert" className="p-6 text-sm text-red-600">{error}</p>;
  return <FormBody key={id ?? 'new'} detail={data ?? null} />;
}

function FormBody({ detail }: { detail: StockReconciliationDetail | null }) {
  const router = useRouter();
  const editing = !!detail;
  const idempotencyKey = useRef<string>(crypto.randomUUID());
  const [month, setMonth] = useState(String(detail?.month ?? new Date().getMonth() + 1));
  const [year, setYear] = useState(String(detail?.year ?? new Date().getFullYear()));
  const [rows, setRows] = useState<Row[]>(() => detail?.lines.map(fromLine) ?? []);
  const [loadingRows, setLoadingRows] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notes, setNotes] = useState(detail?.notes ?? '');
  const { dirty, markSaved } = useDirty({ month, year, notes, rows });
  useUnsavedChanges(dirty);

  const loadSuggestions = async (nextMonth = month, nextYear = year) => {
    setLoadingRows(true);
    setLoadError('');
    try {
      const suggestions = await getStockReconciliationSuggestions({ month: Number(nextMonth), year: Number(nextYear) });
      setRows(suggestions.map(fromLine));
    } catch (err) {
      setRows([]);
      setLoadError(err instanceof ApiError ? err.message : 'Gagal memuat saran pemutihan.');
    } finally {
      setLoadingRows(false);
    }
  };

  const patchRow = (itemId: number, patch: Partial<Row>) => setRows((prev) => prev.map((row) => row.itemId === itemId ? { ...row, ...patch } : row));

  const handleSave = async () => {
    if (saving) return;
    if (rows.length === 0) { setError('Tidak ada barang untuk diproses.'); return; }
    if (rows.some((row) => !physicalQtyValid(row.jumlah))) { setError('Jumlah fisik harus 0 sampai 1.000.000, maksimal 3 angka di belakang koma.'); return; }
    setSaving(true);
    setError('');
    const input = {
      month: Number(month),
      year: Number(year),
      notes: notes.trim() || undefined,
      lines: rows.map((row) => ({
        itemId: row.itemId,
        physicalQty: toNum(row.jumlah),
        reviewedSystemQty: row.reviewedSystemQty ?? undefined,
        note: row.keterangan.trim() || undefined,
      })),
    };
    try {
      if (!editing) idempotencyKey.current = crypto.randomUUID();
      const saved = editing ? await updateStockReconciliation(detail.id, input) : await createStockReconciliation(input, idempotencyKey.current);
      markSaved();
      router.push(`/dashboard/ppic/transaksi/pemutihan-stok/${saved.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal menyimpan pemutihan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pb-10">
      <Link href="/dashboard/ppic/transaksi/pemutihan-stok" className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-gray-600 hover:text-gray-900"><ArrowLeft className="h-4 w-4" />Kembali ke Pemutihan Stok</Link>
      <div className="rounded-lg border border-gray-200 bg-white overflow-hidden">
        <div className="p-6">
          <PageTitle title={editing ? 'Edit draft pemutihan' : 'Buat pemutihan stok'} description="Angka sistem hanya untuk review PPIC. Sesuaikan jumlah fisik sebelum posting." />
          <div className={`${FIELD_GRID} mt-4`}>
            <div>
              <span className={LABEL}>Bulan</span>
              <SelectField aria-label="Bulan" value={month} disabled={editing || saving} className="h-10 w-full"
                options={BULAN.map((name, i) => ({ value: String(i + 1), label: name }))}
                onValueChange={(value) => { setMonth(value); if (!editing) void loadSuggestions(value, year); }} />
            </div>
            <div>
              <span className={LABEL}>Tahun</span>
              <SelectField aria-label="Tahun" value={year} disabled={editing || saving} className="h-10 w-full"
                options={[new Date().getFullYear() - 1, new Date().getFullYear(), new Date().getFullYear() + 1].map((value) => ({ value: String(value), label: String(value) }))}
                onValueChange={(value) => { setYear(value); if (!editing) void loadSuggestions(month, value); }} />
            </div>
            <div className="flex items-end">
              {!editing && <Button type="button" onClick={() => void loadSuggestions()} disabled={loadingRows || saving} variant="outline">{loadingRows ? 'Memuat...' : 'Muat Saran'}</Button>}
            </div>
            <div className="sm:col-span-2 lg:col-span-4">
              <label htmlFor="pemutihan-catatan" className={LABEL}>Catatan</label>
              <input id="pemutihan-catatan" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} disabled={saving} className={INPUT} />
            </div>
          </div>
          {loadError && <p role="alert" className={`${FORM_ERROR} mt-3`}>{loadError}</p>}
        </div>

        <ScrollableTable ariaLabel="Tabel pemutihan stok">
          <table className={cn(TABLE, 'whitespace-nowrap')}>
            <thead className={`${STICKY_HEAD_CLASS} ${THEAD}`}>
              <tr>
                {['No', 'Kode Barang', 'Nama Barang', 'Kategori', 'Satuan', 'Stok Sistem', 'Jumlah Fisik', 'Selisih', 'Harga Satuan', 'Keterangan'].map((label) => <th key={label} scope="col" className={`px-6 py-3 ${label.startsWith('Stok') || label.startsWith('Jumlah') || label.startsWith('Selisih') || label.startsWith('Harga') ? 'text-right' : ''}`}>{label}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => {
                const system = row.reviewedSystemQty ?? row.systemQty;
                const diff = row.jumlah === '' ? null : toNum(row.jumlah) - (system ?? 0);
                return (
                  <tr key={row.itemId} className={TR}>
                    <td className={cn(TD, 'text-gray-500')}>{index + 1}</td>
                    <td className={cn(TD, 'font-mono text-xs text-gray-600')}>{row.itemCode ?? '-'}</td>
                    <td className={cn(TD, 'font-medium text-gray-800')}>{row.itemName}</td>
                    <td className={TD}><KategoriBadge category={row.category} /></td>
                    <td className={cn(TD, 'text-gray-700')}>{row.unit}</td>
                    <td className={cn(TD, 'text-right text-gray-700')}>{fmt(system)}</td>
                    <td className="px-4 py-2 w-32">
                      <input {...PHYSICAL_QTY_INPUT} aria-label={`Jumlah fisik ${row.itemName}`} value={row.jumlah} onChange={(e) => patchRow(row.itemId, { jumlah: decimalOnlyMax(e.target.value, 3) })} disabled={saving} className={`${INPUT} text-right`} />
                    </td>
                    <td className={`px-6 py-3 text-right font-bold ${diff != null && diff < 0 ? 'text-red-600' : 'text-gray-700'}`}>{diff == null ? '-' : diff.toLocaleString('id-ID')}</td>
                    <td className={cn(TD, 'text-right text-gray-700')}>{fmt(row.unitPrice)}</td>
                    <td className="px-4 py-2 min-w-44">
                      <input aria-label={`Keterangan ${row.itemName}`} value={row.keterangan} maxLength={255} onChange={(e) => patchRow(row.itemId, { keterangan: e.target.value })} disabled={saving} className={INPUT} />
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && <tr><td colSpan={10} className={TD_EMPTY}>Belum ada barang. Muat saran untuk periode ini.</td></tr>}
            </tbody>
          </table>
        </ScrollableTable>
      </div>

      {error && <p role="alert" className={`${FORM_ERROR} mt-4`}>{error}</p>}
      <div className={`${FORM_FOOTER} mt-6`}>
        <Button type="button" onClick={() => void handleSave()} disabled={saving || rows.length === 0} className="inline-flex items-center gap-2"><Save className="w-4 h-4" />{saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Draft'}</Button>
      </div>
    </div>
  );
}
