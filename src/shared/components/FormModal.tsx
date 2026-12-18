"use client";

import type { ComponentProps, ReactNode } from "react";
import Modal from "./Modal";
import { useDirty, useGuardedClose } from "@/shared/hooks/useUnsavedChanges";

type Slot = ReactNode | ((requestClose: () => void) => ReactNode);

// Modal berisi form: menutupnya (X, Esc, atau tombol Batal lewat requestClose) meminta konfirmasi bila isian sudah berubah.
// `dirtyValue` = nilai form yang dipantau; simpan sukses menutup lewat onClose milik pemanggil, tanpa konfirmasi.
export default function FormModal({ dirtyValue, onClose, children, footer, ...rest }: Omit<ComponentProps<typeof Modal>, "children" | "footer"> & { dirtyValue: unknown; children: Slot; footer?: Slot }) {
  const { dirty } = useDirty(dirtyValue);
  const requestClose = useGuardedClose(dirty, onClose);
  const close = () => { void requestClose(); };
  return (
    <Modal {...rest} onClose={close} footer={typeof footer === "function" ? footer(close) : footer}>
      {typeof children === "function" ? children(close) : children}
    </Modal>
  );
}
