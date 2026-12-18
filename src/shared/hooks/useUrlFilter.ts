"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";

// Filter yang nilai awalnya dibaca dari query URL (tautan dari dashboard, mis. `?status=pending`).
// Param tidak ada: `fallback`. Param ada tapi bukan salah satu `allowed`: `fallback`. Param kosong (`?status=`): "" (semua).
// Mengubah filter ikut memperbarui URL lewat history.replaceState (Next menyinkronkannya ke useSearchParams),
// supaya muat ulang dan tautan yang dibagikan tetap sama.
export function useUrlFilter<T extends string>(key: string, allowed: readonly string[], fallback: T | "" = ""): readonly [T | "", (next: T | "") => void] {
  const params = useSearchParams();
  const [value, setValue] = useState<T | "">(() => {
    const raw = params?.get(key);
    if (raw === null || raw === undefined) return fallback;
    return raw === "" || allowed.includes(raw) ? (raw as T | "") : fallback;
  });
  const set = (next: T | "") => {
    setValue(next);
    const url = new URL(window.location.href);
    url.searchParams.set(key, next);
    window.history.replaceState(window.history.state, "", url);
  };
  return [value, set] as const;
}
