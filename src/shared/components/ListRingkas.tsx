import React from 'react';

// Tampilkan `batas` entri pertama; sisanya di dropdown agar baris tabel tidak membesar.
export default function ListRingkas({ items, batas = 2, gap = 'space-y-2', noun = 'barang' }: { items: React.ReactNode[]; batas?: number; gap?: string; noun?: string }) {
  const sisa = items.slice(batas);
  return (
    <>
      <ul className={gap}>{items.slice(0, batas).map((node, i) => <li key={i}>{node}</li>)}</ul>
      {sisa.length > 0 && (
        <details className="mt-2">
          <summary className="cursor-pointer text-xs font-semibold text-[#FF8A00]">Lihat {sisa.length} {noun} lainnya</summary>
          <ul className={`mt-2 ${gap}`}>{sisa.map((node, i) => <li key={i}>{node}</li>)}</ul>
        </details>
      )}
    </>
  );
}
