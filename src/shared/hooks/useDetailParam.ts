"use client";

import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

// Id record yang terbuka disimpan di query `detail`: push saat membuka (Back menutup), replace saat pindah record.
// `key` hanya perlu diganti bila satu halaman punya dua daftar dengan panel masing-masing.
export function useDetailParam(key = "detail") {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const detailId = params?.get(key) ?? null;

  const url = useCallback((id: string | number | null) => {
    const next = new URLSearchParams(params?.toString() ?? "");
    if (id === null) next.delete(key);
    else next.set(key, String(id));
    const qs = next.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  }, [params, pathname, key]);

  const openDetail = (id: string | number) => router.push(url(id));
  const closeDetail = () => router.replace(url(null));
  const setDetail = (id: string | number) => router.replace(url(id));
  const n = detailId === null ? NaN : Number(detailId);
  return {
    detailId,
    /** Id numerik (null bila kosong atau bukan angka), untuk daftar dengan id number. */
    detailNo: Number.isFinite(n) ? n : null,
    openDetail,
    closeDetail,
    setDetail,
    /** Buka (push) bila belum ada panel terbuka, pindah (replace) bila sudah; null menutup. */
    show: (id: number | string | null) => (id === null ? closeDetail() : detailId === null ? openDetail(id) : setDetail(id)),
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
