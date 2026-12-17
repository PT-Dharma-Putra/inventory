import { describe, expect, it } from "vitest";
import { parseScanCode } from "./global-scan";

describe("parseScanCode", () => {
  it("memakai teks apa adanya, URL diambil kodenya", () => {
    expect(parseScanCode(" BRG-001 ")).toBe("BRG-001");
    expect(parseScanCode("https://x.id/dashboard?code=BRG-002")).toBe("BRG-002");
    expect(parseScanCode("https://x.id/barang/BRG-003")).toBe("BRG-003");
  });
});
