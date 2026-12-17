import { visibleNav, SUPERADMIN_PATH } from "./nav";
import type { AuthUser } from "./types";

// Halaman Data barang tempat detail barang dibuka: superadmin ke miliknya, lainnya ke divisi pertama yang terlihat.
export function itemTargetPath(user: AuthUser): string {
  if (user.isSuperadmin) return `${SUPERADMIN_PATH}/master/data-barang`;
  for (const d of visibleNav(user))
    for (const g of d.groups) {
      const hit = g.items.find((i) => i.href.endsWith("/data-barang"));
      if (hit) return hit.href;
    }
  return "/dashboard";
}
