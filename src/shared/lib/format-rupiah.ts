const id = (n: number, digits: number) => n.toLocaleString("id-ID", { maximumFractionDigits: digits });

// Compact rupiah for dashboard cards, e.g. "Rp 143,5 jt", "Rp 2,34 jt", "Rp 1,2 M". Under one million the full figure is kept.
// Put the full value (formatRupiah) in the title; tables keep the full format.
export function formatRupiahRingkas(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  const units: [number, string][] = [[1e12, "T"], [1e9, "M"], [1e6, "jt"]];
  for (const [size, suffix] of units) {
    if (abs >= size) {
      const n = abs / size;
      return `${sign}Rp ${id(n, n >= 100 ? 1 : 2)} ${suffix}`;
    }
  }
  return `${sign}Rp ${id(abs, 0)}`;
}
