import { describe, it, expect } from "vitest";
import { breadcrumbFor } from "./breadcrumb";

describe("breadcrumbFor", () => {
  it("builds Divisi > Grup for a menu page and uses the menu name as default title", () => {
    expect(breadcrumbFor("/dashboard/superadmin/master/data-barang")).toEqual({
      trail: [{ label: "Super Admin" }, { label: "Master data" }],
      label: "Data barang",
    });
  });

  it("links the parent menu on a child page", () => {
    const { trail, label } = breadcrumbFor("/dashboard/superadmin/master/data-barang/12");
    expect(label).toBeNull();
    expect(trail.at(-1)).toEqual({ label: "Data barang", href: "/dashboard/superadmin/master/data-barang" });
  });

  it("knows top-level sidebar links", () => {
    expect(breadcrumbFor("/dashboard/notifications")).toEqual({ trail: [], label: "Notifikasi" });
  });
});
