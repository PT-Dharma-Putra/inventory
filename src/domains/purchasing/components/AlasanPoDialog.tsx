"use client";

import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import Modal from '@/shared/components/Modal';
import { LABEL, TEXTAREA } from '@/shared/components/form-styles';

export const MAX_ALASAN_PO = 255;

// Dialog alasan wajib untuk batalkan dan tutup sisa PO. Galat server (mis. 409) tampil di dalam dialog.
export default function AlasanPoDialog({ title, note, confirmLabel, busyLabel, onConfirm, onClose }: {
  title: string;
  note: ReactNode;
  confirmLabel: string;
  busyLabel: string;
  onConfirm: (reason: string) => Promise<void>;
  onClose: () => void;
}) {
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const trimmed = reason.trim();

  const submit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving || !trimmed) return;
    setSaving(true);
    setError('');
    try {
      await onConfirm(trimmed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses PO.');
      setSaving(false);
    }
  };

  return (
    <Modal
      title={title}
      size="sm"
      onClose={() => { if (!saving) onClose(); }}
      footer={<>
        <Button type="button" variant="outline" disabled={saving} onClick={onClose}>Batal</Button>
        <Button type="submit" form="alasan-po-form" variant="destructive" disabled={saving || !trimmed}>{saving ? busyLabel : confirmLabel}</Button>
      </>}
    >
      <form id="alasan-po-form" onSubmit={submit} className="text-left">
        <div className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{note}</div>
        <label htmlFor="alasan-po" className={LABEL}>Alasan</label>
        <textarea id="alasan-po" value={reason} maxLength={MAX_ALASAN_PO} disabled={saving} onChange={(event) => setReason(event.target.value)} rows={4} className={TEXTAREA} />
        <p className="text-right text-xs text-gray-500">{reason.length}/{MAX_ALASAN_PO}</p>
        {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
      </form>
    </Modal>
  );
}
