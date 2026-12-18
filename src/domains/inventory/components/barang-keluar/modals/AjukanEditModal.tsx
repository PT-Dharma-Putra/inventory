"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import Modal from "@/shared/components/Modal";
import { LABEL, TEXTAREA } from "@/shared/components/form-styles";

const MAX = 500;

// Alasan pengajuan edit bersifat opsional; dikirim ke peninjau.
export default function AjukanEditModal({ no, busy, onCancel, onSubmit }: {
  no: string | number;
  busy: boolean;
  onCancel: () => void;
  onSubmit: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  return (
    <Modal
      size="sm"
      title={`Ajukan edit ${no}`}
      onClose={onCancel}
      footer={
        <>
          <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>Batal</Button>
          <Button type="button" disabled={busy} onClick={() => onSubmit(reason)}>{busy ? "Mengirim..." : "Ajukan"}</Button>
        </>
      }
    >
      <label htmlFor="alasan-edit" className={LABEL}>Alasan (opsional)</label>
      <textarea
        id="alasan-edit"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        maxLength={MAX}
        rows={3}
        className={TEXTAREA}
      />
      <p className="mt-1 text-right text-xs text-gray-500">{reason.length}/{MAX}</p>
    </Modal>
  );
}
