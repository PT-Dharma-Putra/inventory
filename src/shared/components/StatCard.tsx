"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

interface Props {
  label: string;
  // undefined while loading; pass `error` to show the failure instead of a number.
  value?: React.ReactNode;
  hint?: string;
  // Full value for the tooltip when `value` is abbreviated (e.g. compact rupiah).
  title?: string;
  error?: string;
  // Opsional dan tidak digambar: dipertahankan agar pemanggil lama tetap valid.
  icon?: React.ComponentType<{ className?: string }>;
  tone?: string;
  // Bila ada, kartu menjadi tautan ke daftar terkait (boleh dengan query filter).
  href?: string;
  // Nilai negatif atau mengkhawatirkan (overbudget, rugi): angka tampil merah.
  negative?: boolean;
}

// One summary number on a dashboard. Shows "..." while loading and "-" when the request failed,
// never an invented value.
export default function StatCard({ label, value, hint, title, error, href, negative }: Props) {
  const body = (
    <div className={`h-full rounded-lg border border-gray-200 bg-white px-4 py-3 transition-colors ${href ? "group-hover/stat:border-primary group-focus-visible/stat:border-primary" : ""}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-gray-500">{label}</p>
        {href && (
          <span className="flex shrink-0 items-center text-xs text-primary opacity-0 transition-opacity group-hover/stat:opacity-100 group-focus-visible/stat:opacity-100">
            Lihat<ChevronRight className="size-3" aria-hidden />
          </span>
        )}
      </div>
      <p title={title} className={`mt-1 whitespace-nowrap text-2xl font-semibold ${negative && !error ? "text-red-600" : "text-gray-900"}`} aria-live="polite">{error ? "-" : value ?? "..."}</p>
      {error ? <p role="alert" className="text-xs text-red-600">{error}</p> : hint && <p className="text-xs text-gray-500">{hint}</p>}
    </div>
  );
  return href ? <Link href={href} className="group/stat block h-full min-w-0 rounded-lg outline-none">{body}</Link> : body;
}
