// shared/components/Modal.tsx
"use client";

import React from 'react';
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import { X } from 'lucide-react';
import { Dialog, DialogOverlay, DialogPortal, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const SIZE = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-3xl', xl: 'max-w-5xl' };

// Modal bersama di atas Dialog shadcn (Base UI): fokus terkunci, Esc hanya menutup modal paling atas,
// fokus kembali ke pemicu saat ditutup. Klik di luar modal tidak menutupnya, supaya isian form tidak hilang. Dirender selama komponen ini terpasang; tutup lewat onClose.
export default function Modal({ title, onClose, children, footer, size = 'md' }: {
  title: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: keyof typeof SIZE;
}) {
  return (
    <Dialog open disablePointerDismissal onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogPortal>
        <DialogOverlay className="bg-gray-900/40" />
        <DialogPrimitive.Popup
          data-slot="dialog-content"
          className={cn(
            'fixed inset-0 m-auto h-fit z-50 w-[calc(100%-1rem)] sm:w-[calc(100%-2rem)] max-h-[calc(100dvh-1rem)] sm:max-h-[90dvh] flex flex-col rounded-xl bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-6 text-sm text-gray-700 shadow-xl outline-none duration-150 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0',
            SIZE[size],
          )}
        >
          <div className="flex shrink-0 items-start justify-between gap-4 mb-3 sm:mb-5">
            <DialogTitle className="text-base font-semibold leading-6 text-gray-900">{title}</DialogTitle>
            <DialogPrimitive.Close render={<Button variant="ghost" size="icon-sm" aria-label="Tutup" className="-mr-2 -mt-1 text-gray-500" />}>
              <X />
            </DialogPrimitive.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
          {footer && <div className="flex shrink-0 flex-wrap justify-end gap-2 pt-4 mt-2 border-t border-gray-100 max-sm:*:flex-auto">{footer}</div>}
        </DialogPrimitive.Popup>
      </DialogPortal>
    </Dialog>
  );
}
