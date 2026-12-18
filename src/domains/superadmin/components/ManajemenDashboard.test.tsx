import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { installFakeApi, paged, fail } from "@/test/fake-api";
import { withUser } from "@/test/as-user";
import ManajemenDashboard from "./ManajemenDashboard";

vi.mock("next/navigation", async () => (await import("@/test/next-navigation")).navMock("/dashboard/manajemen"));

const item = (id: number, name: string, stock: number, minimumStock: number | null) => ({ id, name, stock, minimumStock, unit: "pcs", price: 1000, locationCode: "A1" });

describe("Dashboard manajemen", () => {
  it("menampilkan blok perhatian, stok kritis, dan satu blok gagal tidak mengosongkan halaman", async () => {
    installFakeApi({
      "GET /api/v1/items": paged([item(1, "Triplex", 2, 10), item(2, "Lem", 0, null), item(3, "Paku", 50, 5)], { summary: { totalJenis: 3, totalStock: 52 } }),
      "GET /api/v1/bug-reports": fail(500, "Gagal"),
      "GET /api/v1/outbound/edit-requests": paged([]),
      "GET /api/v1/reports/requests": paged([]),
      "GET /api/v1/reports/inbound": paged([]),
      "GET /api/v1/reports/outbound": paged([]),
      "GET /api/v1/outbound/usage": [],
      "GET /api/v1/approvals": paged([]),
      "GET /api/v1/purchase-orders": paged([]),
      "GET /api/v1/audit-logs": paged([]),
    });
    render(withUser(<ManajemenDashboard />, [], true));
    expect(screen.getByText("Perlu perhatian")).toBeTruthy();
    expect(await screen.findByText("Triplex")).toBeTruthy();
    expect(screen.getByText("Lem")).toBeTruthy();
    expect(screen.queryByText("Paku")).toBeNull();
    expect(screen.getByText("Ringkasan per divisi")).toBeTruthy();
    expect(screen.getAllByRole("link", { name: /Buka dashboard/ })).toHaveLength(5);
  });
});
