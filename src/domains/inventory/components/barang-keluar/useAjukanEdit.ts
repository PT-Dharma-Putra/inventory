import { useRef, useState } from "react";
import { requestOutboundEdit } from "@/domains/inventory/api";
import type { OutboundRow } from "@/domains/inventory/types";

// Mengajukan edit ke superadmin; satu pengajuan pada satu waktu. `ajukanEdit` membuka dialog alasan
// (opsional) lewat `pending`; `kirim` mengirim pengajuan.
export function useAjukanEdit({
  reload,
  setActionError,
  onUpdated,
}: {
  reload: () => void;
  setActionError: (message: string) => void;
  onUpdated: (trx: OutboundRow) => void;
}) {
  const [requesting, setRequesting] = useState<number | null>(null);
  const [pending, setPending] = useState<OutboundRow | null>(null);
  const requestingRef = useRef(false);

  const ajukanEdit = (trx: OutboundRow) => setPending(trx);

  const kirim = async (reason: string) => {
    const trx = pending;
    if (!trx || requestingRef.current) return;
    requestingRef.current = true;
    setRequesting(trx.id);
    setActionError("");
    try {
      onUpdated(await requestOutboundEdit(trx.id, reason.trim()));
      setPending(null);
      reload();
    } catch (err) {
      setPending(null);
      setActionError(err instanceof Error ? err.message : "Gagal mengajukan edit.");
    } finally {
      requestingRef.current = false;
      setRequesting(null);
    }
  };

  return { requesting, ajukanEdit, pending, batal: () => setPending(null), kirim };
}
