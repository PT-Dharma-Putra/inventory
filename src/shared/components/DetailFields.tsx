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
