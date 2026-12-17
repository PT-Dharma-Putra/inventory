"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { landingPath } from "../nav";
import { useAuthUser } from "../user-context";

// /dashboard has no content of its own: it forwards to landingPath, or says there is no access.
export default function DashboardEntry() {
  const user = useAuthUser();
  const router = useRouter();
  const target = user ? landingPath(user) : null;
  useEffect(() => {
    if (target && target !== "/dashboard") router.replace(target);
  }, [target, router]);

  if (target !== "/dashboard") return null;
  return (
    <p role="status" className="rounded-lg border border-gray-200 p-6 text-sm text-gray-700">
      Akun Anda belum punya akses ke halaman mana pun. Hubungi Super Admin untuk mengatur peran Anda.
    </p>
  );
}
