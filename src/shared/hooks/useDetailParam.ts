"use client";

import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

const KEY = "detail";

// Id record yang terbuka disimpan di query `detail`: push saat membuka (Back menutup), replace saat pindah record.
export function useDetailParam() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const detailId = params?.get(KEY) ?? null;

  const url = useCallback((id: string | number | null) => {
    const next = new URLSearchParams(params?.toString() ?? "");
    if (id === null) next.delete(KEY);
    else next.set(KEY, String(id));
    const qs = next.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  }, [params, pathname]);

  return {
    detailId,
    openDetail: (id: string | number) => router.push(url(id)),
    closeDetail: () => router.replace(url(null)),
    setDetail: (id: string | number) => router.replace(url(id)),
  };
}

// Posisi dan tetangga record terbuka di antara rows (halaman yang sedang tampil).
export function detailNav<T>(rows: T[], rowKey: (row: T) => string | number, detailId: string | null) {
  const index = detailId === null ? -1 : rows.findIndex((r) => String(rowKey(r)) === detailId);
  return {
    index,
    row: index >= 0 ? rows[index] : undefined,
    prev: index > 0 ? rows[index - 1] : undefined,
    next: index >= 0 && index < rows.length - 1 ? rows[index + 1] : undefined,
  };
}
