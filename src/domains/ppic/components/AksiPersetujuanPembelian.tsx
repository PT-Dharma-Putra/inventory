"use client";

import { Button } from '@/components/ui/button';
import { useState } from 'react';
import { useCan } from '@/domains/auth/user-context';
import { ApiError } from '@/shared/lib/api-client';
import { approveApproval, rejectApproval, requestApprovalRevision } from '../api';
import { isPemohonPpic, PPIC_STEP, PURCHASING_STEP, type PermintaanPembelian } from '../data/pembelian';


// The same decisions are available to PPIC and Purchasing, only at their own step.
export default function AksiPersetujuanPembelian({ permintaan, reload, tahap }: { permintaan: PermintaanPembelian; reload: () => void; tahap: 'ppic' | 'purchasing' }) {
  const canApprove = useCan('purchase-request.approve');
  const [mode, setMode] = useState<'revisi' | 'tolak' | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (tahap === 'ppic' && permintaan.statusApi === 'pending' && isPemohonPpic(permintaan.bagian)) return <p className="text-sm text-gray-600">Permintaan dibuat PPIC dan disetujui otomatis.</p>;
  if (permintaan.statusApi !== 'pending') return <p className="text-sm text-gray-600">Status permintaan: <span className="font-bold text-gray-900">{permintaan.status}</span></p>;
  const step = tahap === 'ppic' ? PPIC_STEP : PURCHASING_STEP;
  if (permintaan.currentStepOrder !== step) return <p className="text-sm text-gray-600">{permintaan.currentStepOrder === PURCHASING_STEP ? 'Menunggu persetujuan Purchasing.' : 'Menunggu persetujuan PPIC.'}</p>;
  if (!canApprove) return <p className="text-sm text-gray-600">Anda tidak memiliki izin menyetujui permintaan pembelian.</p>;

  const jalankan = async (aksi: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await aksi();
      setMode(null);
      setNote('');
      reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memproses permintaan.');
    } finally {
      setBusy(false);
    }
  };

  const kirimCatatan = () => {
    if (!note.trim()) {
      setError('Catatan wajib diisi.');
      return;
    }
    void jalankan(() => (mode === 'tolak' ? rejectApproval(permintaan.id, note.trim()) : requestApprovalRevision(permintaan.id, note.trim())));
  };

  return (
    <div className="flex flex-col items-end gap-3 w-full">
      {mode && (
        <div className="w-full max-w-md flex flex-col gap-2">
          <label htmlFor="catatan-keputusan" className="text-sm font-medium text-gray-800">
            Catatan {mode === 'tolak' ? 'penolakan' : 'revisi'}
          </label>
          <textarea
            id="catatan-keputusan"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            rows={3}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
          />
        </div>
      )}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <div className="flex flex-wrap items-center justify-end gap-4">
        {mode ? (
          <>
            <Button variant="outline" type="button" disabled={busy} onClick={() => { setMode(null); setError(''); }} className="min-w-24 px-8">Batal</Button>
            <Button type="button" disabled={busy} onClick={kirimCatatan} className="min-w-24 px-8">Kirim</Button>
          </>
        ) : (
          <>
            <Button variant="outline" type="button" disabled={busy} onClick={() => setMode('tolak')} className="min-w-24 px-8">Tolak</Button>
            <Button variant="outline" type="button" disabled={busy} onClick={() => setMode('revisi')} className="min-w-24 px-8">Revisi</Button>
            <Button type="button" disabled={busy} onClick={() => void jalankan(() => approveApproval(permintaan.id))} className="min-w-24 px-8">Setuju</Button>
          </>
        )}
      </div>
    </div>
  );
}

