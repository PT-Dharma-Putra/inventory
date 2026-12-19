import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { installFakeApi, paged } from "@/test/fake-api";
import { pickOption } from "@/test/pick-option";
import LaporanMasalah from "./LaporanMasalah";
vi.mock('next/navigation', async () => (await import('@/test/next-navigation')).navMock('/dashboard/superadmin/sistem/laporan-masalah'));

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
  it("opens filtered to Baru, without a status column", async () => {
    const api = installFakeApi({ "GET /api/v1/bug-reports": paged([row]) });
    render(<LaporanMasalah />);
    expect(await screen.findByText("Tabel barang keluar kosong")).toBeTruthy();
    expect(screen.getByText("Staf Gudang")).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Filter status" }).textContent).toContain("Baru");
    expect(api.calls("GET /api/v1/bug-reports").at(-1)?.query.get("status")).toBe("OPEN");
    expect(screen.queryByRole("columnheader", { name: "Status" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Tinjau" })).toBeNull();
  });

  it("shows the status column on Semua status and resets to Baru when reopened", async () => {
    const api = installFakeApi({ "GET /api/v1/bug-reports": paged([]) });
    const first = render(<LaporanMasalah />);
    await waitFor(() => expect(api.calls("GET /api/v1/bug-reports")).toHaveLength(1));
    await pickOption("Filter status", "Semua status");
    await waitFor(() => expect(api.calls("GET /api/v1/bug-reports").at(-1)?.query.has("status")).toBe(false));
    expect(screen.getByRole("columnheader", { name: "Status" })).toBeTruthy();
    first.unmount();

    render(<LaporanMasalah />);
    expect(screen.getByRole("combobox", { name: "Filter status" }).textContent).toContain("Baru");
  });

  it("opens the drawer from a keyboard Enter and moves a new report to Diproses with its note", async () => {
    const api = installFakeApi({
      "GET /api/v1/bug-reports": paged([row]),
      "PATCH /api/v1/bug-reports/3": { ...row, status: "DIPROSES", itNote: "Sedang dicek" },
    });
    render(<LaporanMasalah />);
    const rowEl = (await screen.findByText("Tabel barang keluar kosong")).closest("tr") as HTMLElement;
    fireEvent.keyDown(rowEl, { key: "Enter" });

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Admin Gudang")).toBeTruthy();
    fireEvent.change(within(dialog).getByLabelText("Catatan IT"), { target: { value: "Sedang dicek" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Simpan & Proses" }));
    await waitFor(() => expect(api.calls("PATCH /api/v1/bug-reports/3")[0]?.body).toEqual({ status: "DIPROSES", itNote: "Sedang dicek" }));
    expect(api.calls("PATCH /api/v1/bug-reports/3")).toHaveLength(1);
    // The drawer stays on the same report after the save.
    expect(await within(screen.getByRole("dialog")).findByRole("button", { name: "Simpan & Selesai" })).toBeTruthy();
  });

  it("saves only the IT note from the drawer", async () => {
    const api = installFakeApi({
      "GET /api/v1/bug-reports": paged([{ ...row, status: "DIPROSES", itNote: "Catatan awal" }]),
      "PATCH /api/v1/bug-reports/3": { ...row, status: "DIPROSES", itNote: "Sudah dicek" },
    });
    render(<LaporanMasalah />);
    fireEvent.click(await screen.findByText("Tabel barang keluar kosong"));

    const dialog = await screen.findByRole("dialog");
    const note = within(dialog).getByLabelText("Catatan IT") as HTMLTextAreaElement;
    expect(note.value).toBe("Catatan awal");
    fireEvent.change(note, { target: { value: "Sudah dicek" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Simpan catatan" }));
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
