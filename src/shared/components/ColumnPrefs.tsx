"use client";

import { useEffect, type RefObject } from 'react';
import { MIN_COL_WIDTH, tablePrefs, useTablePrefs, type ColMeta } from '@/shared/lib/table-prefs';

// Kolom disembunyikan dan dilebarkan lewat CSS per indeks kolom pada tabel utama (tanpa menyentuh sel), jadi satu mekanisme untuk semua tabel.
// Dipasang di dalam elemen pembungkus tabel; kolom dibaca dari baris header terakhir.
// Terkunci (tidak bisa disembunyikan): kolom tanpa label (centang, chevron), kolom beku, kolom "Aksi", dan kolom berlabel pertama.
function readColumns(table: HTMLTableElement) {
  const head = table.tHead?.rows[table.tHead.rows.length - 1];
  const ths = head ? Array.from(head.cells) : [];
  let seenFirst = false;
  const cols: ColMeta[] = ths.map((th) => {
    const label = th.textContent?.trim() ?? '';
    const first = !!label && !seenFirst;
    if (label) seenFirst = true;
    return { label, locked: !label || first || /^aksi$/i.test(label) || !!th.style.left || !!th.style.right };
  });
  return { ths, cols };
}

// Offset kolom beku mengikuti lebar kolom yang sebenarnya (setelah ditarik), disalin ke semua baris.
function syncPinOffsets(table: HTMLTableElement, ths: HTMLTableCellElement[]) {
  const left: Record<number, number> = {};
  const right: Record<number, number> = {};
  let acc = 0;
  ths.forEach((th, i) => { if (th.style.left) { left[i] = acc; acc += th.getBoundingClientRect().width; } });
  acc = 0;
  for (let i = ths.length - 1; i >= 0; i--) if (ths[i].style.right) { right[i] = acc; acc += ths[i].getBoundingClientRect().width; }
  if (!Object.keys(left).length && !Object.keys(right).length) return;
  table.querySelectorAll(':scope > thead > tr, :scope > tbody > tr').forEach((tr) => {
    Array.from(tr.children).forEach((cell, i) => {
      const el = cell as HTMLElement;
      if (i in left && el.style.left) el.style.left = `${left[i]}px`;
      if (i in right && el.style.right) el.style.right = `${right[i]}px`;
    });
  });
}

// Pegangan tarik dipasang langsung ke DOM (bukan portal): header sering berisi teks yang dikelola React.
// Dipasang ulang tiap render bila hilang (mis. teks header diganti React).
const LINE_IDLE = 'h-full w-0.5 bg-primary/50 opacity-0 transition-opacity hover:opacity-100';
function attachHandle(th: HTMLTableCellElement, tableId: string, label: string) {
  let h = th.querySelector<HTMLElement>(':scope > [data-col-resize]');
  if (h) { h.dataset.label = label; return; }
  h = document.createElement('span');
  h.setAttribute('aria-hidden', 'true');
  h.dataset.colResize = '';
  h.dataset.label = label;
  h.className = 'absolute right-0 top-0 z-30 flex h-full w-2 cursor-col-resize touch-none select-none justify-center';
  const line = document.createElement('span');
  line.className = LINE_IDLE;
  h.appendChild(line);
  let start: { x: number; w: number } | null = null;
  const lbl = () => h!.dataset.label ?? '';
  h.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    start = { x: e.clientX, w: th.getBoundingClientRect().width };
    h!.setPointerCapture?.(e.pointerId);
    line.className = 'h-full w-0.5 bg-primary';
  });
  h.addEventListener('pointermove', (e) => { if (start) tablePrefs.setWidth(tableId, lbl(), Math.max(MIN_COL_WIDTH, start.w + e.clientX - start.x)); });
  const end = () => { start = null; line.className = LINE_IDLE; };
  h.addEventListener('pointerup', end);
  h.addEventListener('pointercancel', end);
  h.addEventListener('click', (e) => e.stopPropagation());
  h.addEventListener('dblclick', () => tablePrefs.resetWidth(tableId, lbl()));
  th.appendChild(h);
}

export default function ColumnPrefs({ tableId, rootRef }: { tableId: string; rootRef: RefObject<HTMLElement | null> }) {
  const prefs = useTablePrefs(tableId);

  // Setiap render: header bisa berubah (kolom baru, data dimuat) dan baris baru perlu offset beku yang benar.
  useEffect(() => {
    const table = rootRef.current?.querySelector('table');
    if (!table) return;
    table.dataset.tcols = tableId;
    const read = readColumns(table);
    tablePrefs.register(tableId, read.cols);
    read.ths.forEach((th, i) => {
      if (getComputedStyle(th).position === 'static') th.style.position = 'relative';
      if (read.cols[i].label) attachHandle(th, tableId, read.cols[i].label);
    });
    syncPinOffsets(table, read.ths);
  });

  const sel = (i: number) => `table[data-tcols="${tableId}"] > :is(thead,tbody) > tr > :nth-child(${i + 1}):not([colspan])`;
  // Tabel mode kartu (data-cards): lebar kolom hanya berlaku dari sm; di bawahnya sel mengikuti kartu.
  const widthSel = (i: number) => `@media (min-width:640px){${sel(i)}`;
  const css = prefs.cols.flatMap((c, i) => {
    const w = prefs.widths[c.label];
    return [
      !c.locked && prefs.hidden.includes(c.label) ? `${sel(i)}{display:none!important}` : '',
      w ? `table[data-tcols="${tableId}"]:not([data-cards]) > :is(thead,tbody) > tr > :nth-child(${i + 1}):not([colspan]){width:${w}px!important;min-width:${w}px!important;max-width:${w}px!important;overflow:hidden;text-overflow:ellipsis}${widthSel(i)}{width:${w}px!important;min-width:${w}px!important;max-width:${w}px!important;overflow:hidden;text-overflow:ellipsis}}` : '',
    ];
  }).filter(Boolean).join('');

  return (
    <>
      {css && <style>{css}</style>}
    </>
  );
}
