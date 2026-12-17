"use client";

import { Button } from "@/components/ui/button";
import { useState } from "react";
import { Filter, Search } from "lucide-react";
import { useCan } from "@/domains/auth/user-context";
import { toDateRange } from "@/domains/inventory/date";
import { formatAngka } from "@/domains/ppic/data/dokubah";
import { getPurchaseOrder, listPurchaseOrders } from "@/domains/purchasing/api";
import { PO_STATUS_LABEL, STATUS_TONE } from "@/domains/purchasing/components/POBarang";
import DateFilter from "@/shared/components/DateFilter";
import Pagination from "@/shared/components/Pagination";
import { useSort } from "@/shared/components/SortableTh";
import DataTable from "@/shared/components/DataTable";
import StatusBadge from "@/shared/components/StatusBadge";
import { ExportExcellButton } from "@/shared/components/Tombol";
import ActionIcon from "@/shared/components/ActionIcon";
import RowActions from "@/shared/components/RowActions";
import DetailPoModal from "./DetailPoModal";
import type { PurchaseOrder, PurchaseOrderLine } from "@/domains/purchasing/types";
import { downloadCsv } from "@/shared/lib/csv";
import { mapConcurrent } from "@/shared/lib/map-concurrent";
import { useApiData } from "@/shared/lib/use-api-data";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import { usePage } from "@/shared/lib/use-page";
import { formatDate } from "@/shared/lib/format-date";

const PAGE_SIZE = 20;
const HEADERS = ["No", "Tanggal", "Nomor PO", "No SPK", "Kode Barang", "Nama Barang", "Satuan", "Qty PO", "Diterima", "Sisa", "Supplier", "Status"];

// Barang yang di-PO, hanya lihat. Paginasi mengikuti PO; satu PO bisa berisi beberapa baris barang.
export default function RealisasiSPK() {
  const canView = useCan("purchase-order.view");
  const [searchQuery, setSearchQuery] = useState("");
  const search = useDebouncedValue(searchQuery.trim());
  const { sort, toggle, params: sortParams } = useSort();
  const [showFilter, setShowFilter] = useState(false);
  const [detail, setDetail] = useState<{ po: PurchaseOrder; line: PurchaseOrderLine } | null>(null);
  const [day, setDay] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const range = toDateRange(day, month, year);
  const activeCount = [day, month, year].filter(Boolean).length;
  const filterKey = JSON.stringify([search, sortParams, range]);
  const [page, setPage] = usePage(filterKey);
  const { data, loading, error } = useApiData(
    async () => {
      if (!canView) return { rows: [], total: 0 };
      const list = await listPurchaseOrders({ page, pageSize: PAGE_SIZE, search: search || undefined, ...sortParams, ...range });
      // Daftar PO tidak membawa baris barang, jadi detail diambil per PO.
      const orders = await mapConcurrent(list.rows, 4, (po) => getPurchaseOrder(po.id));
      return {
        total: list.total,
        rows: orders.flatMap((po) => po.barang.map((line) => ({ po, line }))),
      };
    },
    `produksi-barang-po|${canView}|${filterKey}|${page}`,
    "Gagal memuat barang PO.",
  );
  const rows = loading || error ? [] : (data?.rows ?? []);

  const handleExport = () =>
    downloadCsv(`Barang_PO_halaman-${page}.csv`, [
      HEADERS,
      ...rows.map(({ po, line }, i) => [
        i + 1, po.tanggalPo.slice(0, 10), po.nomorPo, line.noSpk || "-", line.kodeBarang, line.namaBarang, line.satuan,
        line.jumlah, line.qtyReceived ?? 0, line.sisa ?? line.jumlah, po.supplierName, PO_STATUS_LABEL[po.status] ?? po.status,
      ]),
    ]);

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
      <div className="mb-8">
        <h1 className="text-xl font-bold tracking-tight text-gray-900 mb-1 uppercase">PO BARANG</h1>
        <p className="text-gray-500 text-sm">Barang yang dipesan lewat PO beserta jumlah yang sudah diterima gudang.</p>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <div className="p-5 border-b border-gray-100 bg-gray-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="relative w-full max-w-md">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              maxLength={100}
              placeholder="Cari PO"
              aria-label="Cari PO"
              className="w-full pl-3 pr-10 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 bg-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
            />
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-800 pointer-events-none" />
          </div>
          <div className="flex items-center gap-2">
            <ExportExcellButton onClick={handleExport} disabled={rows.length === 0} />
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowFilter((v) => !v)}
              aria-expanded={showFilter}
              className={showFilter || activeCount > 0 ? "bg-primary-tint border-primary/30 text-primary" : "text-gray-600"}
            >
              <Filter className="w-4 h-4" />
              <span>Filter{activeCount > 0 ? ` (${activeCount})` : ""}</span>
            </Button>
          </div>
        </div>

        {showFilter && (
          <DateFilter
            day={day}
            month={month}
            year={year}
            onDayChange={setDay}
            onMonthChange={setMonth}
            onYearChange={setYear}
            onReset={() => { setDay(""); setMonth(""); setYear(""); }}
          />
        )}

        {!canView && <p role="alert" className="mx-5 mt-5 text-sm text-gray-500">Anda tidak memiliki izin untuk melihat PO Barang.</p>}
        {error && <p role="alert" className="mx-5 mt-5 p-3 bg-red-50 text-red-600 text-sm rounded-lg">{error}</p>}

        <div className="overflow-x-auto">
          <DataTable<{ po: PurchaseOrder; line: PurchaseOrderLine }>
            columns={[
              { key: "no", label: "No", className: "text-gray-500", render: (r) => rows.indexOf(r) + 1 },
              { key: "tanggal", label: "Tanggal", sortKey: "date", className: "font-bold text-gray-900", render: ({ po }) => formatDate(po.tanggalPo) },
              { key: "nomorPo", label: "Nomor PO", className: "font-bold text-gray-900", render: ({ po }) => po.nomorPo },
              { key: "noSpk", label: "No SPK", render: ({ line }) => line.noSpk || "-" },
              { key: "kodeBarang", label: "Kode Barang", render: ({ line }) => line.kodeBarang },
              { key: "namaBarang", label: "Nama Barang", render: ({ line }) => line.namaBarang },
              { key: "satuan", label: "Satuan", render: ({ line }) => line.satuan },
              { key: "jumlah", label: "Qty PO", render: ({ line }) => formatAngka(line.jumlah) },
              { key: "diterima", label: "Diterima", render: ({ line }) => formatAngka(line.qtyReceived ?? 0) },
              { key: "sisa", label: "Sisa", render: ({ line }) => formatAngka(line.sisa ?? line.jumlah) },
              { key: "supplier", label: "Supplier", render: ({ po }) => po.supplierName },
              { key: "status", label: "Status", sortKey: "status", render: ({ po }) => <StatusBadge tone={STATUS_TONE[po.status] ?? "gray"}>{PO_STATUS_LABEL[po.status] ?? po.status}</StatusBadge> },
              {
                key: "aksi",
                label: "Aksi",
                align: "center",
                render: ({ po, line }) => (
                  <div className="flex justify-center">
                    <RowActions label={`Aksi ${line.namaBarang}`} items={[{ key: "detail", label: `Lihat Detail ${line.namaBarang} ${po.nomorPo}`, icon: <ActionIcon action="detail" />, onClick: () => setDetail({ po, line }) }]} />
                  </div>
                ),
              },
            ]}
            rows={rows}
            rowKey={({ line }) => line.id}
            sort={sort}
            onSort={toggle}
            loading={loading}
            empty="Belum ada barang PO."
            className="whitespace-nowrap"
          />
        </div>
        {detail && <DetailPoModal po={detail.po} line={detail.line} onClose={() => setDetail(null)} />}
        <Pagination page={page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onPageChange={setPage} />
      </div>
    </div>
  );
}
