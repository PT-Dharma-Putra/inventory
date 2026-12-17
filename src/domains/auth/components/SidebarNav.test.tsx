import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import SidebarNav from "./SidebarNav";
import type { AuthUser } from "../types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("./LaporMasalahButton", () => ({ default: () => null }));

const user: AuthUser = {
  id: 1, username: "admin", email: "admin@example.com", roleId: 1,
  roleName: "Superadmin", isSuperadmin: true, permissions: [],
};

describe("notifications sidebar", () => {
  it.each([true, false])("shows the shared Notifikasi link for superadmin=%s and highlights it", (isSuperadmin) => {
    const onNavigate = vi.fn();
    render(<SidebarNav user={{ ...user, isSuperadmin }} pathname="/dashboard/notifications" onNavigate={onNavigate} />);
    const link = screen.getByRole("link", { name: "Notifikasi" });
    expect(link.getAttribute("href")).toBe("/dashboard/notifications");
    expect(link.className).toContain("bg-primary-tint");
    fireEvent.click(link);
    expect(onNavigate).toHaveBeenCalledOnce();
  });
});

describe("dashboard sidebar", () => {
  it("menampilkan Dashboard menuju divisi role dan bukan Overview", () => {
    const ppic: AuthUser = {
      ...user, username: "ppic", isSuperadmin: false, domainCode: "ppic",
      permissions: ["purchase-request.create", "material-request.create", "item.view"],
    };
    render(<SidebarNav user={ppic} pathname="/dashboard/ppic" />);
    expect(screen.queryByText("Overview")).toBeNull();
    const link = screen.getByRole("link", { name: "Dashboard" });
    expect(link.getAttribute("href")).toBe("/dashboard/ppic");
    expect(link.className).toContain("bg-primary-tint");
  });

  it("superadmin hanya punya satu Dashboard menuju landing superadmin", () => {
    render(<SidebarNav user={user} pathname="/dashboard/superadmin" />);
    const links = screen.getAllByRole("link", { name: "Dashboard" });
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute("href")).toBe("/dashboard/superadmin");
  });
});

describe("production sidebar", () => {
  it("menampilkan divisi Manajemen kosong untuk domain manajemen", () => {
    render(<SidebarNav user={{ ...user, isSuperadmin: false, domainCode: "manajemen" }} pathname="/dashboard" />);
    const title = screen.getByText("Manajemen");
    const section = title.closest("details")!;
    expect(title.closest("summary")).not.toBeNull();
    expect(section.querySelectorAll("a")).toHaveLength(0);
    expect(section.open).toBe(true);
    fireEvent.click(title);
    expect(section.open).toBe(false);
    fireEvent.click(title);
    expect(section.open).toBe(true);
    expect(screen.queryByRole("link", { name: "Manajemen" })).toBeNull();
  });

  it("tidak menampilkan divisi Manajemen untuk role divisi lain", () => {
    render(<SidebarNav user={{ ...user, isSuperadmin: false, domainCode: "inventory", permissions: ["inbound.view"] }} pathname="/dashboard/gudang" />);
    expect(screen.queryByText("Manajemen")).toBeNull();
    expect(screen.getByText("Gudang")).not.toBeNull();
  });

  it.each([true, false])("menampilkan menu Produksi untuk superadmin atau pengguna Produksi: superadmin=%s", (isSuperadmin) => {
    render(<SidebarNav user={{ ...user, isSuperadmin, domainCode: isSuperadmin ? null : "produksi", permissions: isSuperadmin ? [] : ["item.view", "purchase-order.view", "material-request.view"] }} pathname="/dashboard/produksi/master/data-barang" />);
    const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('a[href^="/dashboard/produksi/"]'));
    expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Data barang", "/dashboard/produksi/master/data-barang"],
      ["PO barang", "/dashboard/produksi/laporan/PO-barang"],
    ]);
    if (!isSuperadmin) {
      const section = screen.getByText("Produksi").closest("details")!;
      expect(Array.from(section.querySelectorAll("summary")).map((summary) => summary.textContent)).toEqual(["Produksi", "Master", "Laporan"]);
    }
    expect(links[0].className).toContain("bg-primary-tint");
  });

  it.each(["material-request.view", "material-request.create"])("menyembunyikan link Permintaan Barang walaupun punya %s", (permission) => {
    render(<SidebarNav user={{ ...user, isSuperadmin: false, domainCode: "produksi", permissions: [permission] }} pathname="/dashboard/produksi/transaksi/permintaan-barang" />);
    expect(screen.queryByRole("link", { name: "Permintaan barang", hidden: true })).toBeNull();
    expect(screen.queryByRole("link", { name: "Data barang" })).toBeNull();
    expect(screen.queryByRole("link", { name: "PO barang" })).toBeNull();
  });

  it("menyembunyikan menu Produksi tanpa permission baca barang atau PO", () => {
    render(<SidebarNav user={{ ...user, isSuperadmin: false, domainCode: "produksi" }} pathname="/dashboard/produksi" />);
    expect(screen.queryByText("Produksi")).toBeNull();
  });

  it("tidak menampilkan divisi yang disembunyikan (#6)", () => {
    render(<SidebarNav user={user} pathname="/dashboard/superadmin" />);
    expect(document.querySelector('a[href*="gudang-barang-jadi"]')).toBeNull();
  });
});

describe("pemilih divisi superadmin", () => {
  const hrefs = () => Array.from(document.querySelectorAll("a")).map((a) => a.getAttribute("href")!);
  const stored = (key: string) => { localStorage.setItem(`navDivision:${user.id}`, key); };

  it("hanya menampilkan menu divisi yang dipilih, di bawah grup tetap superadmin", () => {
    localStorage.clear();
    stored("ppic");
    render(<SidebarNav user={user} pathname="/dashboard/superadmin" />);
    expect(hrefs()).toContain("/dashboard/superadmin/users");
    expect(hrefs()).toContain("/dashboard/superadmin/master/data-barang");
    expect(hrefs()).toContain("/dashboard/ppic/master/data-barang");
    expect(hrefs().some((h) => h.startsWith("/dashboard/gudang/") || h.startsWith("/dashboard/purchasing/"))).toBe(false);
  });

  it("mengikuti divisi dari path saat ada, dan tanpa pilihan memakai divisi pertama", () => {
    localStorage.clear();
    const { unmount } = render(<SidebarNav user={user} pathname="/dashboard/purchasing/master/data-barang" />);
    expect(hrefs().some((h) => h.startsWith("/dashboard/purchasing/"))).toBe(true);
    expect(hrefs().some((h) => h.startsWith("/dashboard/ppic/"))).toBe(false);
    unmount();
    render(<SidebarNav user={user} pathname="/dashboard/superadmin" />);
    expect(hrefs().some((h) => h.startsWith("/dashboard/gudang/"))).toBe(true);
  });

  it("menu yang disembunyikan tidak muncul walau divisinya dipilih", () => {
    localStorage.clear();
    stored("ppic");
    render(<SidebarNav user={user} pathname="/dashboard/superadmin" />);
    for (const h of ["/dashboard/ppic/transaksi/dokubah", "/dashboard/ppic/laporan/rekap-dokubah", "/dashboard/ppic/master/penawaran-harga"]) {
      expect(hrefs()).not.toContain(h);
    }
  });
});

describe("sidebar diciutkan (rail)", () => {
  it("hanya ikon dengan tooltip, tanpa teks menu", () => {
    render(<SidebarNav user={{ ...user, isSuperadmin: false, domainCode: "inventory", permissions: ["inbound.view"] }} pathname="/dashboard/gudang" rail />);
    const link = screen.getByRole("link", { name: "Notifikasi" });
    expect(link.getAttribute("title")).toBe("Notifikasi");
    expect(link.textContent).toBe("");
  });
});
