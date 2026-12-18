import { describe, expect, it } from "vitest";
import { formatRupiahRingkas } from "./format-rupiah";

describe("formatRupiahRingkas", () => {
  it("memadatkan jutaan, miliar, dan menjaga angka kecil utuh", () => {
    expect(formatRupiahRingkas(143_500_000)).toBe("Rp 143,5 jt");
    expect(formatRupiahRingkas(2_340_000)).toBe("Rp 2,34 jt");
    expect(formatRupiahRingkas(1_200_000_000)).toBe("Rp 1,2 M");
    expect(formatRupiahRingkas(950_000)).toBe("Rp 950.000");
    expect(formatRupiahRingkas(-2_340_000)).toBe("-Rp 2,34 jt");
  });
});
