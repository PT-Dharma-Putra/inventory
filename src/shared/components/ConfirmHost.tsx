"use client";

import { useEffect, useState } from 'react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';

type ConfirmOptions = {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  // Konfirmasi dengan mengetik: tombol lanjut baru aktif setelah teks ini diketik persis (mis. 'HAPUS').
  typeToConfirm?: string;
};
type Pending = ConfirmOptions & { resolve: (ok: boolean) => void };

let show: ((p: Pending) => void) | null = null;

// Pengganti window.confirm: `if (!(await confirmAction({ title: 'Hapus barang?', destructive: true }))) return;`
// Butuh <ConfirmHost /> terpasang (root layout). Tanpa host, jatuh ke window.confirm.
export function confirmAction(options: ConfirmOptions): Promise<boolean> {
  if (!show) return Promise.resolve(window.confirm(options.description ? `${options.title}\n\n${options.description}` : options.title));
  return new Promise((resolve) => show!({ ...options, resolve }));
}

export default function ConfirmHost() {
  const [pending, setPending] = useState<Pending | null>(null);
  const [typed, setTyped] = useState('');

  useEffect(() => {
    show = (p) => { setTyped(''); setPending(p); };
    return () => { show = null; };
  }, []);

  const close = (ok: boolean) => {
    pending?.resolve(ok);
    setPending(null);
  };

  return (
    <AlertDialog open={pending !== null} onOpenChange={(open) => { if (!open) close(false); }}>
      <AlertDialogContent className="max-h-[calc(100dvh-1rem)] overflow-y-auto bg-white p-6 shadow-xl">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-base font-semibold text-gray-900">{pending?.title}</AlertDialogTitle>
          {pending?.description && <AlertDialogDescription className="text-sm text-gray-600">{pending.description}</AlertDialogDescription>}
        </AlertDialogHeader>
        {pending?.typeToConfirm && (
          <input
            autoFocus
            aria-label={`Ketik ${pending.typeToConfirm} untuk melanjutkan`}
            placeholder={`Ketik ${pending.typeToConfirm}`}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-base md:text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary"
          />
        )}
        <AlertDialogFooter className="max-sm:flex-row max-sm:*:flex-1">
          <AlertDialogCancel onClick={() => close(false)}>{pending?.cancelLabel ?? 'Batal'}</AlertDialogCancel>
          <AlertDialogAction disabled={!!pending?.typeToConfirm && typed !== pending.typeToConfirm} variant={pending?.destructive ? 'destructive' : 'default'} onClick={() => close(true)}>
            {pending?.confirmLabel ?? 'Ya, lanjutkan'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
