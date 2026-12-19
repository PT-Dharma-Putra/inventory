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
