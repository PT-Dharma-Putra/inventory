// Form standard, taken from the barang keluar form. Use these instead of local copies.
export const LABEL = 'block text-sm text-gray-800 mb-1.5';
export const INPUT =
  'w-full h-10 px-3 border border-gray-300 rounded-lg text-base md:text-sm text-gray-800 bg-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:bg-gray-50 disabled:text-gray-500 aria-invalid:border-red-400 aria-invalid:bg-red-50 transition-colors';
export const TEXTAREA = INPUT.replace('h-10', 'min-h-20 py-2');
export const FIELD_GRID = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-4';
export const FIELD_ERROR = 'mt-1 text-xs text-red-600';
export const FORM_ERROR = 'mb-3 p-3 bg-red-50 text-red-600 text-sm rounded-lg';
// Di bawah sm tombol berbagi lebar penuh (tiap anak flex-auto); dari sm tombol tetap selebar isinya.
export const FORM_FOOTER = 'border-t border-gray-200 pt-4 flex flex-wrap items-center justify-end gap-3 max-sm:*:flex-auto';

// Line-item table inside a form.
export const LINE_WRAP = 'mt-4 overflow-x-auto border-t border-l border-gray-300 rounded-sm';
export const LINE_TABLE = 'w-full text-sm border-collapse';
export const LINE_THEAD = 'sticky top-0 z-10 bg-gray-100 text-gray-900';
export const LINE_CELL = 'border-b border-r border-gray-300';
export const LINE_TH = `${LINE_CELL} px-2 py-2.5 font-medium whitespace-nowrap text-left`;
export const LINE_TD = `${LINE_CELL} px-2 py-1.5 align-middle`;
export const LINE_TD_READONLY = `${LINE_TD} text-gray-700`;
export const LINE_INPUT =
  'w-full px-2 py-1.5 border border-gray-300 rounded-md text-base md:text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary';

// Di bawah md tabel baris jadi kartu: tiap sel menulis labelnya di data-label.
export const LINE_CARD_WRAP = 'max-md:overflow-visible max-md:border-0';
export const LINE_CARD_BLOCK = 'max-md:block';
export const LINE_CARD_HEAD = 'max-md:hidden';
export const LINE_CARD_ROW = 'max-md:mb-3 max-md:block max-md:rounded-lg max-md:border max-md:border-gray-300 max-md:p-2';
export const LINE_CARD_CELL = 'max-md:flex max-md:items-center max-md:justify-between max-md:gap-3 max-md:border-0 max-md:px-1 max-md:py-1.5 max-md:text-left max-md:before:shrink-0 max-md:before:text-xs max-md:before:text-gray-500 max-md:before:content-[attr(data-label)]';
// Sasaran sentuh 44 px di HP.
export const TOUCH_BTN = 'max-md:flex max-md:size-11 max-md:items-center max-md:justify-center';
export const TOUCH_INPUT = 'max-md:h-11 max-md:text-base';
