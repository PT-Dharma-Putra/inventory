import { useEffect, useState } from "react";
import { getTrackingSpk } from "@/domains/ppic/api";
import type { TrackingSpkDetail } from "@/domains/ppic/types";

// Detail SPK (client dan produk) dari tracking, dimuat ulang tiap SPK berganti.
// data: undefined selagi memuat, null bila gagal dimuat.
export function useDetailSpk(spk: string) {
  const [hasil, setHasil] = useState<{ noSpk: string; data: TrackingSpkDetail | null } | null>(null);
  useEffect(() => {
    if (!spk) return;
    let batal = false;
    getTrackingSpk(spk)
      .then((data) => !batal && setHasil({ noSpk: spk, data }))
      .catch(() => !batal && setHasil({ noSpk: spk, data: null }));
    return () => {
      batal = true;
    };
  }, [spk]);
  const aktif = spk && hasil?.noSpk === spk ? hasil : null;
  return {
    data: aktif ? aktif.data : undefined,
    gagal: !!spk && aktif !== null && aktif.data === null,
    memuat: !!spk && aktif === null,
  };
}
