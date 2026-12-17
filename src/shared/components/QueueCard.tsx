"use client";

import React from "react";
import Link from "next/link";

interface Props {
  title: string;
  // "Lihat semua" target.
  href?: string;
  loading?: boolean;
  error?: string;
  empty?: string;
  // Rows present? false shows `empty` instead of children.
  hasRows: boolean;
  children: React.ReactNode;
}

// One queue table on a dashboard: title, link to the full list, and loading/error/empty states.
export default function QueueCard({ title, href, loading, error, empty = "Belum ada data.", hasRows, children }: Props) {
  return (
    <section className="overflow-hidden rounded-lg border border-gray-200 bg-white">
      <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
        <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
        {href && <Link href={href} className="text-sm font-semibold text-primary hover:text-primary/80">Lihat semua</Link>}
      </div>
      {error ? (
        <p role="alert" className="p-4 text-sm text-red-600">{error}</p>
      ) : loading ? (
        <p className="p-4 text-sm text-gray-500">Memuat...</p>
      ) : !hasRows ? (
        <p className="p-4 text-sm text-gray-500">{empty}</p>
      ) : (
        <div className="overflow-x-auto">{children}</div>
      )}
    </section>
  );
}
