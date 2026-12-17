import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { installFakeApi, paged } from "@/test/fake-api";
import LaporanMasalah from "./LaporanMasalah";

const row = {
  id: 3,
  description: "Tabel barang keluar kosong",
  userAgent: "Mozilla/5.0",
  screenshot: null,
  status: "OPEN",
  reporterName: "Admin Gudang",
  reporterRole: "Staf Gudang",
  handledByName: null,
  itNote: null,
  createdAt: "2026-11-09T02:00:00Z",
  updatedAt: "2026-11-09T02:00:00Z",
};

describe("Laporan Masalah (superadmin)", () => {
  it("lists all reports by default without a page column", async () => {
    installFakeApi({ "GET /api/v1/bug-reports": paged([row]) });
    render(<LaporanMasalah />);
    expect(await screen.findByText("Tabel barang keluar kosong")).toBeTruthy();
    expect(screen.getByText("Staf Gudang")).toBeTruthy();
    expect(screen.queryByText("Halaman")).toBeNull();
    expect(screen.getByRole("tab", { name: "Semua" }).getAttribute("aria-selected")).toBe("true");
  });

  it("applies the selected status tab and resets to Semua when reopened", async () => {
    const api = installFakeApi({ "GET /api/v1/bug-reports": paged([]) });
    const first = render(<LaporanMasalah />);
    await waitFor(() => expect(api.calls("GET /api/v1/bug-reports")).toHaveLength(1));
    fireEvent.click(screen.getByRole("tab", { name: "Baru" }));
    await waitFor(() => expect(api.calls("GET /api/v1/bug-reports").at(-1)?.query.get("status")).toBe("OPEN"));
    first.unmount();

    render(<LaporanMasalah />);
    expect(screen.getByRole("tab", { name: "Semua" }).getAttribute("aria-selected")).toBe("true");
    await waitFor(() => expect(api.calls("GET /api/v1/bug-reports")).toHaveLength(3));
    expect(api.calls("GET /api/v1/bug-reports").at(-1)?.query.has("status")).toBe(false);
  });

  it("opens the detail from the row and moves a new report to Diproses", async () => {
    const api = installFakeApi({
      "GET /api/v1/bug-reports": paged([row]),
      "PATCH /api/v1/bug-reports/3": { ...row, status: "DIPROSES" },
    });
    render(<LaporanMasalah />);
    fireEvent.click(await screen.findByRole("button", { name: "Tinjau" }));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Admin Gudang")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Proses" }));
    await waitFor(() => expect(api.calls("PATCH /api/v1/bug-reports/3")[0]?.body).toEqual({ status: "DIPROSES" }));
    expect(api.calls("PATCH /api/v1/bug-reports/3")).toHaveLength(1);
  });

  it("saves the IT note from the detail modal", async () => {
    const api = installFakeApi({
      "GET /api/v1/bug-reports": paged([{ ...row, status: "DIPROSES", itNote: "Catatan awal" }]),
      "PATCH /api/v1/bug-reports/3": { ...row, itNote: "Sudah dicek" },
    });
    render(<LaporanMasalah />);
    expect(await screen.findByText("Catatan awal")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tinjau" }));

    const dialog = await screen.findByRole("dialog");
    const note = within(dialog).getByLabelText("Catatan IT") as HTMLTextAreaElement;
    expect(note.value).toBe("Catatan awal");
    fireEvent.change(note, { target: { value: "Sudah dicek" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Simpan" }));
    await waitFor(() => expect(api.calls("PATCH /api/v1/bug-reports/3")[0]?.body).toEqual({ itNote: "Sudah dicek" }));
  });

  it("does not poll the list", async () => {
    vi.useFakeTimers();
    try {
      const api = installFakeApi({ "GET /api/v1/bug-reports": paged([]) });
      render(<LaporanMasalah />);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(api.calls("GET /api/v1/bug-reports")).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
