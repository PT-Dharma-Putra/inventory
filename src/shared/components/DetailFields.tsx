import type { ReactNode } from "react";

// Pasangan label/nilai di isi DetailSheet; nilai kosong tampil "-".
export default function DetailFields({ items, className = "mb-6" }: { items: readonly (readonly [string, ReactNode])[]; className?: string }) {
  return (
    <dl className={`${className} grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2`}>
      {items.map(([k, v]) => (
        <div key={k} className="flex flex-col">
          <dt className="text-gray-500">{k}</dt>
          <dd className="font-semibold text-gray-900 break-words">{v === "" || v == null ? "-" : v}</dd>
        </div>
      ))}
    </dl>
  );
}

// Kotak informasi di halaman detail: sejajar dengan kotak tabel di bawahnya, huruf seukuran tabel.
export function DetailCard({ items }: { items: readonly (readonly [string, ReactNode])[] }) {
  return (
    <dl className="mb-4 grid grid-cols-2 gap-x-6 gap-y-3 rounded-lg border border-gray-200 bg-white px-4 py-3 lg:grid-cols-4">
      {items.map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="text-xs text-gray-500">{k}</dt>
          <dd className="mt-0.5 break-words text-sm font-medium text-gray-900">{v === "" || v == null ? "-" : v}</dd>
        </div>
      ))}
    </dl>
  );
}
