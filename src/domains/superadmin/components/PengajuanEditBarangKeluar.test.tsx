import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { vi, describe, expect, it } from "vitest";
import { fail, installFakeApi, paged } from "@/test/fake-api";
import PengajuanEditBarangKeluar from "./PengajuanEditBarangKeluar";
import { pickOption } from "@/test/pick-option";
vi.mock('next/navigation', async () => (await import('@/test/next-navigation')).navMock('/dashboard/superadmin/persetujuan/pengajuan-edit'));

const row = {
  request: {
    id: 3,
    outboundId: 8,
    status: "PENDING",
    requestedBy: 1,
    requestedAt: "2026-11-09T02:00:00Z",
    reviewedBy: null,
    reviewedAt: null,
    editedAt: null,
  },
  outbound: {
    id: 8,
    noTransaksi: "OUT-000008",
    clientName: "PT Jaya",
    spk: "SPK-1",
    itemName: "Meja",
  },
  requestedByName: "Admin Gudang",
};

describe("Pengajuan Edit Barang Keluar", () => {
  it("lists pending requests and approves once without changing warehouse data", async () => {
    const api = installFakeApi({
      "GET /api/v1/outbound/edit-requests": paged([row]),
      "POST /api/v1/outbound/8/edit-request/approve": {},
    });
    render(<PengajuanEditBarangKeluar />);
    expect(await screen.findByText("OUT-000008")).toBeTruthy();
    expect(screen.getByText("Admin Gudang")).toBeTruthy();
    expect(api.calls("GET /api/v1/outbound/edit-requests")[0].query.get("status")).toBe("PENDING");
    fireEvent.click(screen.getByText("OUT-000008"));
    const approve = await screen.findByRole("button", { name: "Setujui edit barang keluar 8" });
    fireEvent.click(approve);
    fireEvent.click(approve);
    await waitFor(() => expect(api.calls("POST /api/v1/outbound/8/edit-request/approve")).toHaveLength(1));
    expect(api.calls("POST /api/v1/outbound/8/edit-request/approve")).toHaveLength(1);
    expect(api.calls("PUT /api/v1/outbound/8")).toHaveLength(0);
  });

  it("approves from the row icon without opening the detail sheet", async () => {
    const api = installFakeApi({
      "GET /api/v1/outbound/edit-requests": paged([{ ...row, request: { ...row.request, reason: "Salah qty" } }]),
      "POST /api/v1/outbound/8/edit-request/approve": {},
    });
    render(<PengajuanEditBarangKeluar />);
    expect(await screen.findByText("Salah qty")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Setujui OUT-000008" }));
    await waitFor(() => expect(api.calls("POST /api/v1/outbound/8/edit-request/approve")).toHaveLength(1));
    expect(screen.queryByRole("button", { name: "Tolak edit barang keluar 8" })).toBeNull();
  });

  it("rejects a request and exposes the server error on a review conflict", async () => {
    const api = installFakeApi({
      "GET /api/v1/outbound/edit-requests": paged([row]),
      "POST /api/v1/outbound/8/edit-request/reject": fail(409, "Pengajuan sudah ditinjau."),
    });
    render(<PengajuanEditBarangKeluar />);
    fireEvent.click(await screen.findByText("OUT-000008"));
    fireEvent.click(await screen.findByRole("button", { name: "Tolak edit barang keluar 8" }));
    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      "Pengajuan sudah ditinjau.",
    );
    expect(api.calls("POST /api/v1/outbound/8/edit-request/reject")).toHaveLength(1);
  });

  it("filters reviewed requests and hides approval actions after review", async () => {
    const api = installFakeApi({
      "GET /api/v1/outbound/edit-requests": paged([
        { ...row, request: { ...row.request, status: "USED" } },
      ]),
    });
    render(<PengajuanEditBarangKeluar />);
    await screen.findByText("OUT-000008");
    await pickOption("Status", "Sudah diedit");
    await waitFor(() =>
      expect(api.calls("GET /api/v1/outbound/edit-requests").at(-1)?.query.get("status")).toBe(
        "USED",
      ),
    );
    fireEvent.click(screen.getByText("OUT-000008"));
    expect(await screen.findByRole("button", { name: "Riwayat edit barang keluar 8" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Setujui edit barang keluar 8" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Tolak edit barang keluar 8" })).toBeNull();
  });
});
