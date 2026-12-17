"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { listItems } from "@/domains/inventory/api";
import { useAuthUser } from "./user-context";
import { itemTargetPath } from "./item-target";

// Halaman yang menangani input scan sendiri memanggil hook ini supaya pendengar global diam.
let disabled = 0;
export function useDisableGlobalScan() {
  useEffect(() => {
    disabled++;
    return () => {
      disabled--;
    };
  }, []);
}

// Label QR berisi kode barang apa adanya; URL (mis. .../?code=XYZ atau .../XYZ) juga diterima.
export function parseScanCode(raw: string): string {
  const text = raw.trim();
  try {
    const url = new URL(text);
    return (url.searchParams.get("code") ?? url.pathname.split("/").filter(Boolean).pop() ?? text).trim();
  } catch {
    return text;
  }
}

const GAP_MS = 40;
const MIN_LEN = 4;
const isEditable = (t: EventTarget | null) =>
  t instanceof Element && !!t.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]');

// Pemindai mengetik cepat lalu Enter: >=4 karakter, jeda <40ms, saat fokus bukan di kolom isian.
export default function GlobalScan() {
  const router = useRouter();
  const user = useAuthUser();

  useEffect(() => {
    if (!user) return;
    let buf = "";
    let last = 0;
    let burst = true;
    const reset = () => {
      buf = "";
      burst = true;
    };
    const onKey = (e: KeyboardEvent) => {
      if (disabled > 0 || isEditable(e.target) || e.ctrlKey || e.metaKey || e.altKey) return reset();
      const now = e.timeStamp;
      if (e.key === "Enter") {
        const ok = burst && buf.length >= MIN_LEN;
        const code = parseScanCode(buf);
        reset();
        if (!ok) return;
        e.preventDefault();
        listItems({ search: code, pageSize: 10 })
          .then((r) => {
            const item = r.rows.find((i) => i.code?.toLowerCase() === code.toLowerCase());
            if (!item) return toast.error(`Barang dengan kode "${code}" tidak ditemukan`);
            toast.success(`Barang ${item.name} ditemukan`);
            router.push(`${itemTargetPath(user)}?detail=${item.id}`);
          })
          .catch(() => toast.error("Gagal mencari barang"));
        return;
      }
      if (e.key.length !== 1) return;
      if (buf && now - last >= GAP_MS) burst = false;
      if (!buf) burst = true;
      buf += e.key;
      last = now;
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [user, router]);

  return null;
}
