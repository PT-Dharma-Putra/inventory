import { useCallback, useEffect, useRef, useState } from 'react';

// Menandai satu baris yang baru disimpan: panggil flash(id) (atau flash([id, ...])) setelah simpan berhasil, pasang rowClass(id) di <tr> (atau lewat rowClassName DataTable).
// Kelas dilepas setelah 5 dtk; animasinya (.row-saved, globals.css) hanya jalan sekali ~2 dtk sejak baris tampil, jadi baris baru yang muncul sesudah reload pun ikut menyala.
export function useSavedRow() {
  const [id, setId] = useState<string[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const flash = useCallback((value: string | number | (string | number)[]) => {
    clearTimeout(timer.current);
    setId([value].flat().map(String));
    timer.current = setTimeout(() => setId([]), 5000);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  const rowClass = useCallback((value: string | number) => (id.includes(String(value)) ? 'row-saved' : undefined), [id]);
  return { flash, rowClass };
}
