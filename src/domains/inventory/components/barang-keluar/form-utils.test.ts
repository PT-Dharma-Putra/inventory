import { describe, expect, it } from "vitest";
import {
  detailItemTampil,
  formatNamaPengambil,
  inputJumlah,
  jumlahValid,
  notesTanpaDetail,
  peringatanDokubah,
  pilihanProdukTracking,
} from "./form-utils";

describe("jumlah pengambilan", () => {
  it.each(["1", "0.5", ".25", "1.25", "1.234", "0.001", ".123", "1000000"])("accepts %s", (value) => {
    expect(jumlahValid(value)).toBe(true);
  });

  it.each(["", "0", "0.00", "-1", "1e2", "1.2345", "0.0001", "0.123456789012345", "1..5", "1000001", "1000000.001", "999999999"])(
    "rejects %s",
    (value) => expect(jumlahValid(value)).toBe(false),
  );

  it("normalizes commas and preserves invalid input for validation", () => {
    expect(inputJumlah("0,75")).toBe("0.75");
    expect(inputJumlah("1.25")).toBe("1.25");
    expect(inputJumlah("e-1.5")).toBe("e-1.5");
  });
});

describe("nilai dokubah", () => {
  it.each(["", "1.125", "0.75", "0.001", "1000000"])("accepts %s", (value) => {
    expect(peringatanDokubah(value)).toBe("");
  });

  it.each(["0", "1.", "1.2345", "1000000.001"])("rejects %s", (value) => {
    expect(peringatanDokubah(value)).not.toBe("");
  });
});

describe("nama pengambil", () => {
  it.each([
    ["pak mul", "Pak Mul"],
    ["PAK MUL", "Pak Mul"],
    ["pAk mUL", "Pak Mul"],
    ["  pak  mul ", "  Pak  Mul "],
    ["ÉLI D'ANGELO", "Éli D'Angelo"],
    ["ALI-SAID", "Ali-Said"],
    ["", ""],
  ])("formats %s as %s without dropping spaces or punctuation", (input, expected) => {
    expect(formatNamaPengambil(input)).toBe(expected);
  });
});

describe("detail produk tracking", () => {
  it("memakai itemDetail, dan hanya jika kosong membaca Detail Item lama dari notes", () => {
    expect(detailItemTampil({ itemDetail: "Baru", notes: "Pengambil: Rudi\nDetail Item: Lama" })).toBe("Baru");
    expect(detailItemTampil({ itemDetail: null, notes: "Pengambil: Rudi\nDetail Item: Lama" })).toBe("Lama");
    expect(detailItemTampil({ itemDetail: null, notes: "Pengambil: Rudi" })).toBe("");
  });

  it("membuang Detail Item lama dari notes saat edit", () => {
    expect(notesTanpaDetail("Pengambil: Rudi\nDetail Item: Lama\nBaris dua")).toBe("Pengambil: Rudi");
    expect(notesTanpaDetail("Pengambil: Rudi")).toBe("Pengambil: Rudi");
    expect(notesTanpaDetail(null)).toBeUndefined();
  });
});

describe("pilihan Nama Item dari tracking", () => {
  it("memberi nama di baris pertama dan ruang · ukuran di baris kedua, hanya bagian yang ada", () => {
    const base = { qty: 1, unit: "unit", keterangan: null, detail: null };
    const opsi = pilihanProdukTracking([
      { ...base, id: 1, name: "Lemari", ruang: "Ruang tamu", panjang: 1.8, lebar: 0.02, tinggi: null },
      { ...base, id: 2, name: "Lemari", ruang: null, panjang: null, lebar: null, tinggi: null },
    ]);
    expect(opsi).toEqual([
      { value: "1", label: "Lemari", description: "Ruang tamu · 1,8 × 0,02 m" },
      { value: "2", label: "Lemari", description: undefined },
    ]);
  });
});
