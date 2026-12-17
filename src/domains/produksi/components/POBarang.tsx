"use client";

import { useState } from "react";
import { Search } from "lucide-react";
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
import { FilterToggle } from "@/domains/inventory/components/data-barang/DataBarangToolbar";
import { detailNav, useDetailParam } from "@/shared/hooks/useDetailParam";
import DetailPoSheet from "./DetailPoSheet";
import type { PurchaseOrder, PurchaseOrderLine } from "@/domains/purchasing/types";
import { downloadCsv } from "@/shared/lib/csv";
import { mapConcurrent } from "@/shared/lib/map-concurrent";
import { useApiData } from "@/shared/lib/use-api-data";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import { usePage } from "@/shared/lib/use-page";
import { formatDate } from "@/shared/lib/format-date";
import PageTitle from '@/shared/components/PageTitle';

const PAGE_SIZE = 20;
const HEADERS = ["No", "Tanggal", "Nomor PO", "No SPK", "Kode Barang", "Nama Barang", "Satuan", "Qty PO", "Diterima", "Sisa", "Supplier", "Status"];

// Barang yang di-PO, hanya lihat. Paginasi mengikuti PO; satu PO bisa berisi beberapa baris barang.
export default function RealisasiSPK() {
  const canView = useCan("purchase-order.view");
  const [searchQuery, setSearchQuery] = useState("");
  const search = useDebouncedValue(searchQuery.trim());
  const { sort, toggle, params: sortParams } = useSort();
  const [showFilter, setShowFilter] = useState(false);
  const detail = useDetailParam();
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

  const lineId = (r: { line: PurchaseOrderLine }) => r.line.id;
  const nav = detailNav(rows, lineId, detail.detailId);

  return (
    <div className="-m-4 md:-m-6 flex flex-col animate-in fade-in duration-500">
      <PageTitle title="PO barang" description="Barang yang dipesan lewat PO beserta jumlah yang sudah diterima gudang." />

      <div className="px-6 py-3 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full max-w-md">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search className="h-4 w-4 text-gray-400" />
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            maxLength={100}
            placeholder="Cari PO"
            aria-label="Cari PO"
            className="block w-full pl-10 pr-3 py-1.5 border border-gray-200 rounded-lg leading-5 bg-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary sm:text-sm transition-all h-9"
          />
        </div>
        <div className="flex items-center gap-1">
          <ExportExcellButton iconOnly onClick={handleExport} disabled={rows.length === 0} />
          <FilterToggle open={showFilter} count={activeCount} onToggle={() => setShowFilter((v) => !v)} />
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

      {!canView && <p role="alert" className="mx-6 mt-4 text-sm text-gray-500">Anda tidak memiliki izin untuk melihat PO Barang.</p>}
      {error && <p role="alert" className="mx-6 mt-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg">{error}</p>}

      <div className="overflow-x-auto">
        <DataTable<{ po: PurchaseOrder; line: PurchaseOrderLine }>
          className="min-w-300"
          pinLeft={2}
          columns={[
            { key: "no", label: "No", width: "56px", className: "text-gray-500", render: (r) => (page - 1) * PAGE_SIZE + rows.indexOf(r) + 1 },
            { key: "nomorPo", label: "Nomor PO", width: "150px", className: "font-bold text-gray-900", render: ({ po }) => po.nomorPo },
            { key: "tanggal", label: "Tanggal", sortKey: "date", render: ({ po }) => formatDate(po.tanggalPo) },
            { key: "noSpk", label: "No SPK", render: ({ line }) => line.noSpk || "-" },
            { key: "kodeBarang", label: "Kode Barang", render: ({ line }) => line.kodeBarang },
            { key: "namaBarang", label: "Nama Barang", render: ({ line }) => line.namaBarang },
            { key: "satuan", label: "Satuan", render: ({ line }) => line.satuan },
            { key: "jumlah", label: "Qty PO", align: "right", render: ({ line }) => formatAngka(line.jumlah) },
            { key: "diterima", label: "Diterima", align: "right", render: ({ line }) => formatAngka(line.qtyReceived ?? 0) },
            { key: "sisa", label: "Sisa", align: "right", render: ({ line }) => formatAngka(line.sisa ?? line.jumlah) },
            { key: "supplier", label: "Supplier", render: ({ po }) => po.supplierName },
            { key: "status", label: "Status", sortKey: "status", render: ({ po }) => <StatusBadge tone={STATUS_TONE[po.status] ?? "gray"}>{PO_STATUS_LABEL[po.status] ?? po.status}</StatusBadge> },
          ]}
          rows={rows}
          rowKey={lineId}
          sort={sort}
          onSort={toggle}
          loading={loading}
          empty="Belum ada barang PO."
          onRowClick={(r) => detail.openDetail(r.line.id)}
          rowClassName={(r) => String(r.line.id) === detail.detailId ? "bg-primary-tint [--pin-bg:var(--primary-tint)] shadow-[inset_3px_0_0_var(--primary)]" : undefined}
        />
      </div>
      {nav.row && (
        <DetailPoSheet
          po={nav.row.po}
          line={nav.row.line}
          position={{ index: nav.index, total: rows.length }}
          onPrev={nav.prev ? () => detail.setDetail(nav.prev!.line.id) : undefined}
          onNext={nav.next ? () => detail.setDetail(nav.next!.line.id) : undefined}
          onClose={detail.closeDetail}
        />
      )}
      <Pagination page={page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onPageChange={setPage} />
    </div>
  );
}
