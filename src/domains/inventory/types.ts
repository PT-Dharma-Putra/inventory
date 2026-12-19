export interface ItemSupplier {
  id: number;
  name: string;
  remainingStock?: number | null;
  price?: number | null;
}

export interface Item {
  id: number;
  // kode internal, dibuat dari lokasi; null sampai barang punya lokasi
  code: string | null;
  // kode bawaan dari file import (supplier/data lama), hanya ditampilkan di bawah nama
  externalCode?: string | null;
  name: string;
  detail?: string | null;
  category: string;
  unit: string;
  price: number;
  // Tanggal harga terakhir menempel. Belum ada di response GET /items; opsional
  // agar UI tetap aman sebelum backend mengirimkannya.
  priceUpdatedAt?: string | null;
  stock: number;
  // Rupiah value of the stock on hand (remaining qty × price over the FIFO layers), from the BE
  stockValue?: number;
  minimumStock?: number | null;
  locationId: number | null;
  supplierId: number | null;
  suppliers?: ItemSupplier[];
  // Path relatif foto barang (dilayani lewat fileUrl); null bila belum ada foto.
  photo?: { thumb: string; display: string } | null;
  createdAt: string | null;
  updatedAt: string | null;
}

// Row shape of GET /items (list): joined with location and supplier, no timestamps.
export type ItemListRow = Omit<Item, "createdAt" | "updatedAt"> & {
  locationCode: string | null;
  supplierName: string | null;
};

export interface CreateItemInput {
  name: string;
  category: string;
  unit: string;
  price?: number;
  supplierId?: number;
}

export interface Location {
  id: number;
  code: string;
  rackName: string;
  rackNumber: string;
  description?: string | null;
}

export interface CreateLocationInput {
  code: string;
  rackName: string;
  rackNumber: string;
  description?: string | null;
}

export interface PaginatedResult<T> {
  rows: T[];
  total: number;
  page: number;
  pageSize: number;
}

// Server-side ordering; the BE accepts only whitelisted columns per list.
export interface SortParams {
  sortBy?: string;
  sortDir?: "asc" | "desc";
}

// Filters of GET /items; "none" means items that have no supplier / location yet.
export interface ItemFilterParams {
  category?: string;
  unit?: string;
  supplierId?: number | "none";
  locationId?: number | "none";
  stock?: "empty";
}

export interface UpdateItemInput {
  minimumStock?: number | null;
  name?: string;
  detail?: string | null;
  category?: string;
  unit?: string;
  price?: number;
  supplierId?: number | null;
}

export interface ListParams {
  page?: number;
  pageSize?: number;
  search?: string;
}

// Transactions, stock opname and material requests of the Gudang (warehouse) division.
export type InboundSource = "SUPPLIER" | "PRODUKSI" | "KLIEN";
export type StatusQc = "PASS" | "PARTIAL_RETUR";

export interface InboundRow {
  id: number;
  date: string;
  itemId: number;
  itemCode: string | null;
  itemName: string;
  locationCode: string | null;
  supplierId: number | null;
  supplierName: string | null;
  source: InboundSource;
  qtyArrived: number;
  qtyPurchased: number | null;
  statusQc: StatusQc | null;
  referenceNo: string | null;
  supplierDeliveryNo: string | null;
  clientName: string | null;
  spk: string | null;
  notes: string | null;
  createdBy: number;
  createdAt: string;
  cancelledAt: string | null;
  cancelledByName: string | null;
  cancelReason: string | null;
}

export interface InboundListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  startDate?: string;
  endDate?: string;
  source?: InboundSource;
  sortBy?: string;
  sortDir?: "asc" | "desc";
}

export interface CreateInboundInput {
  itemId: number;
  date: string;
  source?: "SUPPLIER" | "PRODUKSI";
  supplierId?: number;
  purchaseOrderId?: number;
  purchaseOrderLineId?: number;
  qtyArrived: number;
  qtyPurchased?: number;
  statusQc: StatusQc;
  referenceNo?: string;
  supplierDeliveryNo?: string;
  notes?: string;
}

// SUPPLIER lines point at the submitted PO line; supplier, price and SPK come from there.
export interface InboundBatchLine {
  itemId: number;
  purchaseOrderId: number;
  purchaseOrderLineId: number;
  qtyArrived: number;
  statusQc: StatusQc;
  qtyPurchased?: number;
}

export interface CreateInboundBatchInput {
  date: string;
  source?: "SUPPLIER" | "PRODUKSI";
  notes?: string;
  lines: InboundBatchLine[];
}

export interface CreateInboundReturnInput {
  itemId: number;
  date: string;
  qty: number;
  spk?: string;
  referenceNo?: string;
  notes?: string;
}

export interface InboundReportParams extends Omit<InboundListParams, "search"> {
  q?: string;
}

export interface InboundReport {
  rows: InboundRow[];
  total: number;
  page: number;
  pageSize: number;
  summary: { total: number; supplier: number; produksi: number; klien: number; qtyTotal: number; qtySupplier: number; qtyProduksi: number; qtyKlien: number };
  // same shape, follows every filter incl. source, so it matches the table
  filteredSummary?: { total: number; supplier: number; produksi: number; klien: number; qtyTotal: number; qtySupplier: number; qtyProduksi: number; qtyKlien: number };
}

export type WarehouseType = "BAHAN_BAKU" | "WIP" | "BARANG_JADI";
export type RecipientType = "PRODUKSI" | "KLIEN" | "INTERNAL";

export interface OutboundLine {
  itemId: number;
  itemCode: string | null;
  itemName: string;
  locationCode: string | null;
  qty: number;
  pic: string;
}

export interface OutboundRow {
  id: number;
  // Made by the API (OUT-000042).
  noTransaksi?: string;
  date: string;
  clientName: string;
  spk: string;
  itemName: string;
  warehouseType: WarehouseType;
  recipientType: RecipientType;
  notes: string | null;
  // Produk dari tracking yang dipilih (SPK saja); null untuk INTERNAL atau transaksi lama.
  trackingItemId: number | null;
  // Dibangun server dari keterangan dan dimensi produk. Null untuk transaksi lama.
  itemDetail: string | null;
  createdBy: number;
  createdAt: string;
  lines: OutboundLine[];
  editRequest?: OutboundEditRequest | null;
  cancelledAt: string | null;
  cancelledByName: string | null;
  cancelReason: string | null;
}

export interface OutboundListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  startDate?: string;
  endDate?: string;
  warehouseType?: WarehouseType;
  recipientType?: RecipientType;
}

export interface CreateOutboundInput {
  date: string;
  spk: string;
  itemName: string;
  // Defaults to BAHAN_BAKU on the API; WIP and Barang Jadi are not handled by the FE yet.
  warehouseType?: WarehouseType;
  recipientType: RecipientType;
  notes?: string;
  // Hanya untuk SPK; server mengisi itemName dan itemDetail dari produk tracking ini.
  trackingItemId?: number;
  lines: { itemId: number; qty: number; pic: string }[];
}

export interface OutboundReportParams extends Omit<OutboundListParams, "search">, SortParams {
  q?: string;
}

export interface OutboundReport {
  rows: OutboundRow[];
  total: number;
  page: number;
  pageSize: number;
  summary: { bahanBaku: number; wip: number; barangJadi: number };
  filteredSummary?: { bahanBaku: number; wip: number; barangJadi: number };
}

export type StockOpnameStatus = "OPEN" | "SUBMITTED" | "CANCELLED";
export type StockOpnameScope = "ALL" | "MOVED_TODAY" | "FILTER";
export type StockOpnameLineState = "uncounted" | "counted" | "diff" | "recount";

export interface StockOpnameHeader {
  id: number;
  // Jakarta date the opname was opened.
  month: number;
  year: number;
  scope: StockOpnameScope;
  scopeLabel: string | null;
  notes: string | null;
  status: StockOpnameStatus;
  createdBy: number;
  createdByName: string | null;
  createdAt: string;
  submittedAt: string | null;
  progress: { filled: number; total: number; recount?: number };
  reconciliationId: number | null;
}

export interface StockOpnameRow extends StockOpnameHeader {
  lineCount: number;
  // PPIC only.
  diffCount?: number;
}

export interface StockOpnameLine {
  itemId: number;
  itemCode: string | null;
  itemName: string;
  category: string;
  unit: string;
  physicalQty: number | null;
  note: string | null;
  countedByName: string | null;
  countedAt: string | null;
  recountRequested: boolean;
  locationCode: string | null;
  rackName: string | null;
  photo: { thumb: string; display: string } | null;
  // PPIC only: the BE leaves these out for everybody else (blind count).
  systemQty?: number | null;
  difference?: number | null;
  systemPrice?: number | null;
  currentStock?: number | null;
  movedSinceCount?: boolean;
}

// GET /stock-opname/:id: the header plus every line. Screens read lines page by page from /lines instead.
export interface StockOpnameDetail extends StockOpnameHeader {
  lines: StockOpnameLine[];
}

export interface StockOpnameListParams extends SortParams {
  page?: number;
  pageSize?: number;
  search?: string;
  month?: number;
  year?: number;
  status?: StockOpnameStatus;
}

export interface StockOpnameLinesParams {
  page?: number;
  pageSize?: number;
  search?: string;
  category?: string;
  rack?: string;
  state?: StockOpnameLineState;
  itemId?: number;
  sortBy?: "location" | "difference";
  sortDir?: "asc" | "desc";
}

export interface OpenStockOpnameInput {
  scope: StockOpnameScope;
  categories?: string[];
  racks?: string[];
  notes?: string;
}

export interface SaveStockOpnameLine {
  itemId: number;
  physicalQty: number | null;
  // Omitted keeps the stored note; null clears it.
  note?: string | null;
  // One id per count, reused on retry so the BE never snapshots the same count twice.
  countId?: string;
  // Overwrite a count somebody else saved.
  replace?: boolean;
}

export interface SavedStockOpnameLine {
  itemId: number;
  physicalQty: number | null;
  countedByName: string | null;
  countedAt: string | null;
}

export interface SaveStockOpnameLinesResult {
  saved: SavedStockOpnameLine[];
  conflicts: SavedStockOpnameLine[];
  progress: { filled: number; total: number; recount?: number };
}

export type StockReconciliationStatus = "DRAFT" | "POSTED";

export interface StockReconciliationRow {
  id: number;
  opnameId: number;
  month: number;
  year: number;
  status: StockReconciliationStatus;
  lineCount?: number;
  notes: string | null;
  createdBy: number;
  createdAt: string;
  postedBy: number | null;
  postedByName: string | null;
  postedAt: string | null;
}

export interface StockReconciliationLine {
  itemId: number;
  itemCode: string | null;
  itemName: string;
  unit: string;
  physicalQty: number;
  unitPrice: number;
  note: string | null;
  countedByName: string | null;
  countedAt: string | null;
  // Null for Gudang (blind count).
  reviewedSystemQty: number | null;
  difference: number | null;
  stockBefore: number | null;
  stockAfter: number | null;
}

export interface StockReconciliationDetail extends StockReconciliationRow {
  lines: StockReconciliationLine[];
  // Only on the response of create and post: counted items another opname already superseded.
  skipped?: { itemId: number; itemCode: string | null; itemName: string }[];
}

export interface StockReconciliationListParams extends SortParams {
  page?: number;
  pageSize?: number;
  search?: string;
  month?: number;
  year?: number;
  status?: StockReconciliationStatus;
}

export interface CreateStockReconciliationInput {
  opnameId: number;
  notes?: string;
  lines?: { itemId: number; note: string | null }[];
}

export type MaterialRequestStatus = "PENDING" | "PROSES" | "SELESAI";

export interface MaterialRequestRow {
  id: number;
  requestDate: string;
  spk: string;
  recipientType?: "PRODUKSI" | "INTERNAL";
  clientName: string;
  productionItem: string;
  toolGroup: string;
  status: MaterialRequestStatus;
  notes: string | null;
  createdBy: number;
  createdAt: string;
  updatedAt: string;
  lineCount: number;
}

export interface MaterialRequestLine {
  itemId: number;
  itemCode: string | null;
  itemName: string;
  unit: string;
  locationCode: string | null;
  qty: number;
}

export interface MaterialRequestDetail extends Omit<MaterialRequestRow, "lineCount"> {
  lines: MaterialRequestLine[];
}

export interface CreateMaterialRequestInput {
  requestDate: string;
  spk: string;
  recipientType?: "PRODUKSI" | "INTERNAL";
  productionItem: string;
  toolGroup: string;
  notes?: string;
  lines: { itemId: number; qty: number }[];
}

export interface RequestReportParams extends SortParams {
  page?: number;
  pageSize?: number;
  q?: string;
  status?: MaterialRequestStatus;
  startDate?: string;
  endDate?: string;
}

export interface RequestReport {
  rows: MaterialRequestRow[];
  total: number;
  page: number;
  pageSize: number;
}
export interface RekapPermintaan {
  id: string | number;
  tanggal: string;
  noSPK: string;
  namaKlien: string;
  itemProduksi: string;
  grupTukang: string; 
}

export interface RekapPermintaanItems {
  id: string | number;
  kepalaTukang: string;
  noSPK: string;
  itemPekerjaan: string;
  namaProyek: string;
  tanggalMulai: string;
  tanggalSelesai: string;
  itemBahan: string;
  jumlahPermintaan: number;
  sisaKuotaDokubah: number;
}

// Checklist Dokubah (/api/v1/checklist-dokubah)
export type ChecklistDokubahRow = {
  dokubahId: number;
  kodeDokubah: string;
  namaClient: string;
  namaItem: string;
  noSpk: string;
  hasChecklist: boolean;
};
export type ChecklistRealisasi = { tanggal: string | null; pengambil: string; jumlah: number };
export type ChecklistLine = {
  material: string;
  dokubah: string;
  selisih: string | null;
  realisasi: ChecklistRealisasi[];
  keterangan: string | null;
};
export type ChecklistDokubahInput = {
  kepalaGroup: string | null;
  tglMulai: string | null;
  tglSelesai: string | null;
  kolomRealisasi: number;
  lines: ChecklistLine[];
};
export type ChecklistDokubahDetail = {
  dokubah: { id: number; kodeDokubah: string; namaClient: string; namaItem: string; noSpk: string };
  checklist: (ChecklistDokubahInput & { updatedAt: string }) | null;
};


export interface OutboundEditRequest {
  id: number;
  outboundId: number;
  status: "PENDING" | "APPROVED" | "REJECTED" | "USED";
  reason?: string | null;
  requestedBy: number;
  requestedAt: string;
  reviewedBy: number | null;
  reviewedAt: string | null;
  editedAt: string | null;
}

export interface OutboundEditHistory extends OutboundEditRequest {
  requestedByName: string;
  reviewedByName: string | null;
  beforeValues: OutboundRow | null;
  afterValues: OutboundRow | null;
}

export interface OutboundEditRequestRow {
  request: OutboundEditRequest;
  outbound: Omit<OutboundRow, "lines" | "editRequest">;
  requestedByName: string;
}
