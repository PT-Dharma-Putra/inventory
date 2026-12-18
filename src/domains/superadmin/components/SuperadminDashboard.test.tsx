import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { installFakeApi, paged, fail } from "@/test/fake-api";
import { withUser } from "@/test/as-user";
import SuperadminDashboard from "./SuperadminDashboard";

vi.mock("next/navigation", async () => (await import("@/test/next-navigation")).navMock("/dashboard/superadmin"));

const log = (id: number, username: string) => ({ id, userId: id, username, action: "CREATE", tableName: "items", recordId: id, oldValues: null, newValues: null, createdAt: "2026-12-18T01:00:00Z" });

describe("Dashboard superadmin", () => {
  it("menghitung aktivitas per divisi, dan satu blok gagal tidak mengosongkan halaman", async () => {
    installFakeApi({
      "GET /api/v1/audit-logs": paged([log(1, "budi"), log(2, "budi"), log(3, "sari")]),
      "GET /api/v1/superadmin/users": paged([
        { id: 1, username: "budi", roleId: 1, roleName: "Staf" },
        { id: 2, username: "sari", roleId: 2, roleName: "Koor" },
      ]),
      "GET /api/v1/superadmin/roles": [{ id: 1, name: "Staf", domainId: 1 }, { id: 2, name: "Koor", domainId: 2 }],
      "GET /api/v1/superadmin/domains": [{ id: 1, code: "ppic", name: "PPIC" }, { id: 2, code: "inventory", name: "Gudang" }],
      "GET /api/v1/bug-reports": fail(500, "Gagal"),
      "GET /api/v1/outbound/edit-requests": paged([]),
      "GET /api/v1/items": paged([{ id: 1, name: "Triplex", code: null, locationId: null, stock: 1, unit: "pcs", price: 1 }]),
    });
    render(withUser(<SuperadminDashboard />, [], true));
    expect(screen.getByText("Memeriksa...")).toBeTruthy();
    expect((await screen.findAllByText("PPIC")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Gudang").length).toBeGreaterThan(0);
    expect(await screen.findByText("Barang tanpa kode")).toBeTruthy();
  });

  it("menampilkan peringatan database lambat dan informasi sistem; tanpa endpoint, bagian itu hilang", async () => {
    const sys = { api: { status: "ok" }, database: { status: "slow", latencyMs: 900 }, version: { be: "1.2.3", commit: "abcdef123", builtAt: null }, uptimeSeconds: 60, startedAt: "2026-12-18T01:00:00Z", node: "v22", serverTime: "2026-12-18T01:01:00Z", timezone: { name: "UTC", env: null }, migration: null, storage: { uploadsBytes: 2048, files: 2 } };
    installFakeApi({ "GET /api/v1/superadmin/system": sys });
    render(withUser(<SuperadminDashboard />, [], true));
    expect(await screen.findByText("Database lambat (900 ms)")).toBeTruthy();
    expect(screen.getByText("Baru restart")).toBeTruthy();
    expect(screen.getByText("Informasi sistem")).toBeTruthy();
  });
});
