import { useState } from 'react';
import type { StockOpnameHeader } from '@/domains/inventory/types';
import FormModal from '@/shared/components/FormModal';
import { Button } from '@/components/ui/button';
import { ApiError } from '@/shared/lib/api-client';
import { FORM_ERROR, LABEL, TEXTAREA } from '@/shared/components/form-styles';
import { formatDate } from '@/shared/lib/format-date';
import { fetchAllPages } from '@/shared/lib/fetch-all';
import { useApiData } from '@/shared/lib/use-api-data';
import { cancelStockOpname, listItemCategories, listLocations } from '@/domains/inventory/api';
import type { BadgeTone } from '@/shared/components/StatusBadge';

// Satu sumber untuk teks status dan format angka opname (daftar, hitung, review, pemutihan).
export function opnameStatus(row: Pick<StockOpnameHeader, 'status' | 'reconciliationId'>): { label: string; tone: BadgeTone } {
  if (row.status === 'OPEN') return { label: 'Sedang dihitung', tone: 'blue' };
  if (row.status === 'CANCELLED') return { label: 'Dibatalkan', tone: 'gray' };
  return row.reconciliationId ? { label: 'Sudah diputihkan', tone: 'green' } : { label: 'Menunggu PPIC', tone: 'amber' };
}

export const opnameTitle = (row: Pick<StockOpnameHeader, 'createdAt'>) => `Opname ${formatDate(row.createdAt)}`;
export const opnameScope = (row: Pick<StockOpnameHeader, 'scope' | 'scopeLabel'>) => row.scopeLabel ?? (row.scope === 'ALL' ? 'Semua barang' : '-');
export const fmtQty = (value: number | null | undefined) => (value == null ? '-' : value.toLocaleString('id-ID'));
// Selisih selalu memakai tanda (+/-) selain warna, supaya terbaca tanpa warna.
export const fmtDiff = (value: number | null | undefined) => (value == null ? '-' : value === 0 ? '0' : `${value > 0 ? '+' : '-'}${Math.abs(value).toLocaleString('id-ID')}`);
export const fmtRp = (value: number | null | undefined) => (value == null ? '-' : `${value < 0 ? '-' : value > 0 ? '+' : ''}Rp ${Math.abs(value).toLocaleString('id-ID')}`);
export const diffTone = (value: number | null | undefined) => (value == null || value === 0 ? 'text-gray-700' : value > 0 ? 'text-green-700' : 'text-red-600');
export const fmtJam = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '-');

// Pilihan kategori dan rak untuk memilih cakupan dan menyaring layar hitung.
export function useOpnameFilterOptions() {
  const { data: categories } = useApiData(() => listItemCategories(), 'opname-kategori', 'Gagal memuat kategori.', 60_000);
  const { data: locations } = useApiData(
    () => fetchAllPages((page, pageSize) => listLocations({ page, pageSize })),
    'opname-rak|all',
    'Gagal memuat rak.',
    60_000,
  );
  return {
    categories: (categories ?? []).map((c) => c.name).sort(),
    racks: [...new Set((locations ?? []).map((l) => l.rackName))].sort(),
  };
}

// Batang tipis "x / y" untuk progres hitung.
export function ProgressBar({ filled, total, className = '' }: { filled: number; total: number; className?: string }) {
  const pct = total > 0 ? Math.min(100, Math.round((filled / total) * 100)) : 0;
  return <div role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={filled} className={`h-1.5 w-full rounded-full bg-gray-100 ${className}`}><div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} /></div>;
}

// Batalkan opname (OPEN, atau sudah dikirim tapi belum diputihkan). confirmAction tidak punya kolom isian, jadi alasan opsional diminta di sini.
export function CancelOpnameModal({ opname, onClose, onDone }: { opname: Pick<StockOpnameHeader, 'id' | 'createdAt'>; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await cancelStockOpname(opname.id, reason.trim() || undefined);
      onDone();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal membatalkan opname.');
      setBusy(false);
    }
  };
  return (
    <FormModal title={`Batalkan ${opnameTitle(opname)}?`} dirtyValue={reason} onClose={() => { if (!busy) onClose(); }} footer={(close) => <>
      <Button type="button" variant="outline" disabled={busy} onClick={close}>Kembali</Button>
      <Button type="button" variant="destructive" disabled={busy} onClick={() => void submit()}>{busy ? 'Membatalkan...' : 'Batalkan opname'}</Button>
    </>}>
      <p className="mb-3 text-sm text-gray-700">Hitungan yang sudah masuk tidak dipakai lagi dan stok tidak berubah.</p>
      <label className={LABEL}>Alasan (boleh kosong)
        <textarea value={reason} maxLength={255} onChange={(e) => setReason(e.target.value)} className={`${TEXTAREA} mt-1.5`} />
      </label>
      {error && <p role="alert" className={`${FORM_ERROR} mt-3`}>{error}</p>}
    </FormModal>
  );
}
