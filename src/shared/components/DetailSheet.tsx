"use client";

import { useEffect } from "react";
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const TYPING = 'input, textarea, select, [role="combobox"], [contenteditable="true"]';

// Panel detail di kanan untuk melihat satu record dengan prev/next antar baris. Klik overlay atau Esc menutup;
// ArrowUp/ArrowDown pindah record selama fokus tidak sedang di kolom isian.
export default function DetailSheet({
  open, onOpenChange, title, subtitle, position, onPrev, onNext, footer, children, width = "w-full sm:max-w-[540px]",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  subtitle?: ReactNode;
  position?: { index: number; total: number };
  onPrev?: () => void;
  onNext?: () => void;
  footer?: ReactNode;
  children: ReactNode;
  width?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
      if (e.defaultPrevented || (e.target instanceof Element && e.target.closest(TYPING))) return;
      const go = e.key === "ArrowUp" ? onPrev : onNext;
      if (!go) return;
      e.preventDefault();
      go();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onPrev, onNext]);

  const atStart = !onPrev || (position ? position.index <= 0 : false);
  const atEnd = !onNext || (position ? position.index >= position.total - 1 : false);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        showCloseButton={false}
        overlayClassName="bg-gray-900/30 backdrop-blur-[2px]"
        className={cn("gap-0 bg-white p-0 data-[side=right]:sm:max-w-[540px]", width)}
      >
        <header className="flex shrink-0 items-start gap-2 border-b border-gray-100 px-5 py-4">
          <div className="flex items-center gap-1">
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Sebelumnya" disabled={atStart} onClick={onPrev}>
              <ChevronLeft aria-hidden />
            </Button>
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Berikutnya" disabled={atEnd} onClick={onNext}>
              <ChevronRight aria-hidden />
            </Button>
          </div>
          <div className="min-w-0 flex-1">
            <SheetTitle className="truncate text-base font-bold text-gray-900">{title}</SheetTitle>
            {subtitle && <SheetDescription className="truncate text-xs">{subtitle}</SheetDescription>}
          </div>
          {position && <span className="mt-1 shrink-0 text-xs text-gray-500">{position.index + 1}/{position.total}</span>}
          <Button type="button" variant="ghost" size="icon-sm" aria-label="Tutup" onClick={() => onOpenChange(false)} className="text-gray-500">
            <X aria-hidden />
          </Button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 text-sm">{children}</div>
        {footer && <footer className="empty:hidden shrink-0 border-t border-gray-100 px-5 py-3">{footer}</footer>}
      </SheetContent>
    </Sheet>
  );
}
