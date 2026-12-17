// Standar tabel daftar (panduan UI, gaya lapang: baris mengikuti --row-h, header tanpa huruf besar, garis antarbaris saja).
// Pakai DataTable bila bisa; konstanta ini untuk tabel yang ditulis manual.
export const TABLE = 'w-full text-left text-sm border-collapse';
export const THEAD = 'bg-white text-sm font-medium text-gray-500 border-b border-gray-200';
export const TH = 'h-(--row-h) px-(--cell-x) whitespace-nowrap font-medium';
export const TD = 'h-(--row-h) px-(--cell-x) py-2 text-gray-700';
export const TR = 'border-b border-gray-100 hover:bg-primary/5';
// Sel ringkas untuk tabel di modal dan baris sub item.
export const TD_COMPACT = 'h-10 px-3 py-1.5 text-gray-700';
export const TD_EMPTY = 'px-4 py-12 text-center text-gray-500';
// Nama panjang: maksimal 2 baris, teks lengkap lewat title.
export const CELL_CLAMP = 'line-clamp-2 break-words';
export const CELL_NUMBER = 'text-right tabular-nums';
