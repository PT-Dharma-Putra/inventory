import type { CSSProperties } from 'react';
// Standar tabel daftar (panduan UI, gaya lapang: baris mengikuti --row-h, header tanpa huruf besar, garis antarbaris saja).
// Pakai DataTable bila bisa; konstanta ini untuk tabel yang ditulis manual.
export const TABLE = 'w-full text-left text-sm border-collapse';
export const THEAD = 'bg-white text-xs font-medium text-gray-500 border-b border-gray-200';
export const TH = 'h-10 px-(--cell-x) whitespace-nowrap text-xs font-medium text-gray-500';
export const TD = 'h-(--row-h) px-(--cell-x) py-2 text-gray-700';
// --pin-bg: warna latar opak untuk sel yang di-pin (sticky), mengikuti status baris. Sel pin memakai var ini, bukan transparan.
export const PIN_HOVER = 'hover:bg-primary/5 hover:[--pin-bg:color-mix(in_srgb,var(--primary)_5%,white)]';
export const PIN_ACTIVE = 'bg-primary/5 [--pin-bg:color-mix(in_srgb,var(--primary)_5%,white)]';
export const PIN_TINT = 'bg-primary-tint [--pin-bg:var(--primary-tint)]';
export const PIN_ZEBRA = 'bg-gray-50/60 [--pin-bg:color-mix(in_srgb,#f9fafb_60%,white)]';
// Fokus baris (keyboard, atau fokus yang dikembalikan saat panel detail ditutup): warna seperti hover + garis aksen di sel pertama.
// Bukan outline, karena outline <tr> tertutup sel kolom beku dan tampak terpotong.
export const ROW_FOCUS = 'outline-none focus-visible:bg-primary/5 focus-visible:[--pin-bg:color-mix(in_srgb,var(--primary)_5%,white)] focus-visible:[&>td:first-child]:shadow-[inset_2px_0_0_var(--primary)]';
export const TR = `border-b border-gray-100 ${PIN_HOVER} ${ROW_FOCUS}`;
// Klik pada kontrol ini di dalam baris tidak dihitung sebagai klik baris.
export const ROW_IGNORE = 'a, button, input, select, textarea, label, [role=checkbox], [role=menuitem], summary, [data-row-click-ignore]';
// Sel ringkas untuk tabel di modal dan baris sub item.
export const TD_COMPACT = 'h-10 px-3 py-1.5 text-gray-700';
export const TD_EMPTY = 'px-4 py-12 text-center text-gray-500 max-sm:text-left';
// Nama panjang: maksimal 2 baris, teks lengkap lewat title.
export const CELL_CLAMP = 'line-clamp-2 break-words whitespace-normal';
export const CELL_NUMBER = 'text-right tabular-nums';

// Mode kartu (di bawah sm, CSS saja, satu DOM): tiap baris jadi kartu, sel menampilkan labelnya lewat atribut data-label.
// DataTable `cards` memakainya; tabel mentah memasang kelas yang sama dan data-label di tiap <td>. Semua `!` agar menang atas kelas sel (w-px, h-(--row-h), kolom beku).
// Sel pertama = judul kartu (title). Kolom yang disembunyikan di kartu: hide. Header hanya tersisa sebagai baris tombol sortir (headRow/thSort).
export const CARD = {
  table: 'max-sm:block! max-sm:min-w-0! max-sm:w-full!',
  thead: 'max-sm:block! max-sm:static!',
  theadHide: 'max-sm:hidden!',
  headRow: "max-sm:flex! max-sm:flex-wrap max-sm:items-center max-sm:gap-1 max-sm:px-3 max-sm:py-1 max-sm:before:text-xs max-sm:before:text-gray-400 max-sm:before:content-['Urutkan']",
  th: 'max-sm:hidden!',
  thSort: 'max-sm:flex! max-sm:items-center max-sm:h-9 max-sm:w-auto! max-sm:min-w-0! max-sm:max-w-none! max-sm:px-2!',
  tbody: 'max-sm:block!',
  tr: 'max-sm:block! max-sm:relative max-sm:px-3 max-sm:py-2.5',
  // Baris tanpa sel data (kosong, rincian): hanya jadi blok.
  full: 'max-sm:block! max-sm:w-auto!',
  td: 'max-sm:flow-root! max-sm:static! max-sm:h-auto! max-sm:w-auto! max-sm:min-w-0! max-sm:max-w-none! max-sm:overflow-visible! max-sm:whitespace-normal! max-sm:bg-transparent! max-sm:px-0! max-sm:py-0.5! max-sm:text-right! max-sm:before:float-left max-sm:before:mr-3 max-sm:before:text-xs max-sm:before:leading-5 max-sm:before:text-gray-500 max-sm:before:content-[attr(data-label)]',
  title: 'max-sm:[&]:text-left! max-sm:font-semibold max-sm:text-gray-900 max-sm:before:hidden',
  // Sel chevron (baris yang bisa dibuka) pindah ke pojok kanan atas kartu; baris itu diberi ruang di kanan.
  expand: 'max-sm:absolute! max-sm:right-1 max-sm:top-1.5 max-sm:z-[1] max-sm:w-auto! max-sm:p-0!',
  trExpand: 'max-sm:pr-10',
  hide: 'max-sm:hidden!',
};

// Kolom beku (sticky). Kolom yang di-pin wajib berlebar tetap (px); offset dihitung dari lebar kolom di depannya.
// Kiri tidak di-pin di bawah sm; bayangan tepi muncul hanya saat area scroll bergeser (atribut data-sl / data-sr, lihat syncScrollEdges).
const PIN_EDGE_L = 'sm:[[data-sl]_&]:shadow-[6px_0_6px_-6px_rgba(0,0,0,0.2)]';
const PIN_EDGE_R = '[[data-sr]_&]:shadow-[-6px_0_6px_-6px_rgba(0,0,0,0.2)]';
export function pin(widths: number[], i: number, left = 0, right = 0, head = false): { className?: string; style?: CSSProperties } {
  const n = widths.length;
  const isL = i < left;
  const isR = !isL && i >= n - right;
  if (!isL && !isR) return {};
  const w = widths[i];
  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
  // Sel isi z-5 (di bawah thead sticky z-10 agar tidak menimpa header saat scroll vertikal); sel header z-20.
  const className = [isL ? 'sm:sticky' : 'sticky', head ? 'z-20 bg-white' : 'z-[5] bg-[var(--pin-bg,white)]',
    isL && i === left - 1 ? PIN_EDGE_L : isR && i === n - right ? PIN_EDGE_R : ''].join(' ');
  return { className, style: { width: w, minWidth: w, maxWidth: w, overflow: 'hidden', textOverflow: 'ellipsis', ...(isL ? { left: sum(widths.slice(0, i)) } : { right: sum(widths.slice(i + 1)) }) } };
}

// Menandai area scroll yang bergeser ke kanan (data-sl) atau masih punya isi di kanan (data-sr).
export function syncScrollEdges(root: HTMLElement, scroller: HTMLElement = root) {
  // Bayangan hanya bila tabel benar-benar bisa digeser (lebih lebar dari area) dan belum mentok di tepi itu.
  const overflow = scroller.scrollWidth - scroller.clientWidth;
  root.toggleAttribute('data-sl', overflow > 2 && scroller.scrollLeft > 0);
  root.toggleAttribute('data-sr', overflow > 2 && scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 2);
}

// Props baris tabel manual yang membuka detail: klik atau Enter/Spasi saat baris terfokus. Kontrol di dalam baris (ROW_IGNORE) diabaikan.
export function rowOpen(open: () => void) {
  return {
    tabIndex: 0,
    onClick: (event: { currentTarget: Element; target: EventTarget }) => {
      if (!event.currentTarget.contains(event.target as Node) || (event.target as Element).closest(ROW_IGNORE)) return;
      open();
    },
    onKeyDown: (event: { key: string; target: EventTarget; currentTarget: Element; preventDefault: () => void }) => {
      if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
      event.preventDefault();
      open();
    },
  };
}
