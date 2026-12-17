import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { installFakeApi, paged } from "@/test/fake-api";
import { AuthUserProvider } from "@/domains/auth/user-context";
import { canAccess } from "@/domains/auth/nav";
import type { AuthUser } from "@/domains/auth/types";
import GudangDashboard from "./GudangDashboard";
import StockOpname from "./StockOpname";

const nav = vi.hoisted(() => ({ pathname: "" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname, useRouter: () => ({ push: vi.fn() }), useParams: () => ({ id: "7" }) }));

const user = (domainCode: string): AuthUser => ({
  id: 1, username: "u", email: "u@x", roleId: 1, roleName: "r", isSuperadmin: false, domainCode,
  permissions: ["item.view", "report.view", "stock-opname.create", "stock-opname.view", "dokubah.view"],
});

describe.each([
  ["inventory", "/dashboard/gudang"],
  ["gudang-barang-jadi", "/dashboard/gudang-barang-jadi"],
])("%s screens", (domainCode, base) => {
  const u = user(domainCode);
  const wrap = (ui: React.ReactElement) => render(<AuthUserProvider user={u}>{ui}</AuthUserProvider>);

  it("dashboard links stay in the division and are accessible", async () => {
    nav.pathname = base;
    installFakeApi({ "GET /api/v1/items": paged([]), "GET /api/v1/reports/inbound": paged([]), "GET /api/v1/reports/outbound": paged([]), "GET /api/v1/reports/requests": paged([]) });
    wrap(<GudangDashboard />);
    const hrefs = (await screen.findAllByRole("link")).map((a) => a.getAttribute("href")!);
    expect(hrefs.length).toBeGreaterThanOrEqual(4);
    for (const h of hrefs) {
      expect(h.startsWith(base + "/")).toBe(true);
      expect(canAccess(u, h)).toBe(true);
    }
  });

  it("Isi opname opens the division route", async () => {
    nav.pathname = `${base}/transaksi/stock-opname`;
    installFakeApi({ "GET /api/v1/stock-opname": paged([{ id: 7, month: 3, year: 2026, status: "OPEN", progress: { filled: 0, total: 10 }, notes: null, createdBy: 1, createdAt: "2026-03-01T00:00:00Z", lineCount: 0 }]) });
    wrap(<StockOpname />);
    const href = (await screen.findByRole("link", { name: /Isi Opname/ })).getAttribute("href")!;
    expect(href).toBe(`${base}/transaksi/stock-opname/isi/7`);
    expect(canAccess(u, href)).toBe(true);
  });
});
