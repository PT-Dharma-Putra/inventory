"use client";

import { useState, type ReactNode } from "react";
import { Ban } from "lucide-react";
import Modal from "@/shared/components/Modal";
import { cancelApproval } from "@/domains/ppic/api";
import { MAX_ALASAN } from "@/domains/inventory/components/BatalkanTransaksi";

// "Batalkan" button of a purchase request with its confirmation dialog. The reason is optional.
// The caller decides whether the button may be shown.
export default function BatalkanPermintaan({ id, onDone, renderTrigger }: { id: number; onDone: () => void; renderTrigger?: (open: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await cancelApproval(id, reason.trim() || undefined);
      setOpen(false);
      setReason("");
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membatalkan permintaan.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {renderTrigger ? renderTrigger(() => setOpen(true)) : <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-red-500 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
      >
        <Ban className="h-3.5 w-3.5" />
        Batalkan
      </button>}
      {open && (
        <Modal
          title="Batalkan Permintaan Pembelian"
          size="sm"
          onClose={() => setOpen(false)}
          footer={
            <>
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg border px-4 py-2 text-sm">
                Batal
              </button>
              <button
                type="submit"
                form="batalkan-permintaan-form"
                disabled={saving}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {saving ? "Membatalkan..." : "Batalkan Permintaan"}
              </button>
            </>
          }
        >
          <form id="batalkan-permintaan-form" onSubmit={submit} className="text-left">
            <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
              Permintaan yang dibatalkan tidak dapat dikembalikan.
            </p>
            <label htmlFor="alasan-batal-permintaan" className="mb-1 block text-sm font-medium text-gray-700">
              Alasan pembatalan (opsional)
            </label>
            <textarea
              id="alasan-batal-permintaan"
              value={reason}
              maxLength={MAX_ALASAN}
              onChange={(e) => setReason(e.target.value)}
              rows={4}
              className="w-full rounded-lg border border-gray-300 p-2 text-sm text-black"
            />
            <p className="text-right text-xs text-gray-500">
              {reason.length}/{MAX_ALASAN}
            </p>
            {error && (
              <p role="alert" className="mt-2 text-sm text-red-600">
                {error}
              </p>
            )}
          </form>
        </Modal>
      )}
    </>
  );
}
