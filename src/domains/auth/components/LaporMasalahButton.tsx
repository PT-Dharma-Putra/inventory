"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { MessageSquareWarning } from "lucide-react";

const LAPORAN_SAYA_HREF = "/dashboard/laporan-masalah";

// Sidebar entry to the user's own reports page (superadmin has its own entry).
export default function LaporMasalahButton({ onNavigate }: { onNavigate?: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Deep link from a notification: /dashboard?laporan=saya
  useEffect(() => {
    if (searchParams.get("laporan") === "saya") router.replace(LAPORAN_SAYA_HREF);
  }, [searchParams, router]);

  const active = pathname === LAPORAN_SAYA_HREF;
  return (
    <div className="mt-4">
      <Link
        href={LAPORAN_SAYA_HREF}
        onClick={onNavigate}
        className={`flex h-9 w-full items-center gap-3 rounded-lg px-3 text-sm transition-colors ${
          active ? "bg-primary-tint font-semibold text-primary" : "font-medium text-gray-700 hover:bg-gray-200/60"
        }`}
      >
        <MessageSquareWarning className="h-5 w-5 shrink-0" />
        <span className="truncate">Laporkan masalah</span>
      </Link>
    </div>
  );
}
