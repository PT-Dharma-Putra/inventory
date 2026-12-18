"use client";

import { useCallback, useEffect, useState } from "react";
import { confirmAction } from "@/shared/components/ConfirmHost";

export const confirmDiscard = () => confirmAction({
  title: "Perubahan belum disimpan. Tinggalkan halaman?",
  confirmLabel: "Tinggalkan",
  cancelLabel: "Tetap di sini",
  destructive: true,
});

// Penjaga perubahan belum disimpan untuk halaman form: prompt bawaan browser saat reload/tutup tab, dan dialog konfirmasi
// saat berpindah lewat tautan internal (sidebar, breadcrumb) atau tombol Back. App router tidak punya event pindah rute,
// jadi klik <a> internal dicegat di fase capture dan Back ditangkap lewat popstate dengan satu entri history sentinel.
// Beberapa form dalam satu halaman boleh memakai hook ini: klik yang sudah dicegat dilewati, sentinel dan dialog Back hanya sekali.
// ponytail: entri sentinel tidak dibuang saat dirty kembali false; paling buruk Back perlu ditekan dua kali di halaman itu.
let sentinelHref = "";
let asking = false;
let leaving = false;
let bypass = false;

export function useUnsavedChanges(dirty: boolean) {

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };

    const onClick = (e: MouseEvent) => {
      if (bypass || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      e.preventDefault();
      e.stopPropagation();
      // Setelah dikonfirmasi, klik ulang tautan yang sama supaya Link Next yang memproses navigasinya.
      void confirmDiscard().then((ok) => { if (!ok) return; bypass = true; a.click(); bypass = false; });
    };

    const onPopState = () => {
      if (asking || leaving) return;
      asking = true;
      void confirmDiscard().then((ok) => {
        asking = false;
        // Pertahankan state history Next (__NA); state lain membuat Next me-reload halaman saat popstate.
        if (!ok) { window.history.pushState(window.history.state, "", window.location.href); return; }
        sentinelHref = "";
        leaving = true;
        window.addEventListener("popstate", () => { leaving = false; }, { once: true });
        window.history.back();
      });
    };

    if (sentinelHref !== window.location.href) { window.history.pushState(window.history.state, "", window.location.href); sentinelHref = window.location.href; }
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPopState);
    };
  }, [dirty]);
}

// Dirty = nilai form sekarang berbeda dari nilai pertama saat `ready` (snapshot JSON). `markSaved()` menjadikan nilai sekarang sebagai dasar baru.
export function useDirty(value: unknown, ready = true) {
  const json = JSON.stringify(value);
  const [base, setBase] = useState<string | null>(null);
  if (ready && base === null) setBase(json); // pola "state turunan" React: set saat render, bukan di effect
  const markSaved = useCallback(() => setBase(json), [json]);
  return { dirty: base !== null && base !== json, markSaved };
}

// Tutup modal berisi form: bila ada isian yang berubah, minta konfirmasi dulu.
export function useGuardedClose(dirty: boolean, onClose: () => void) {
  return useCallback(async () => {
    if (dirty && !(await confirmDiscard())) return;
    onClose();
  }, [dirty, onClose]);
}
