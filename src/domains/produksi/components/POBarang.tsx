"use client";

import { useState } from "react";
import { usePageSize } from '@/shared/lib/use-page-size';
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
import ListToolbar from '@/shared/components/ListToolbar';
import PageTitle from '@/shared/components/PageTitle';

const HEADERS = ["No", "Tanggal", "Nomor PO", "No SPK", "Kode Barang", "Nama Barang", "Satuan", "Qty PO", "Diterima", "Sisa", "Supplier", "Status"];

// Barang yang di-PO, hanya lihat. Paginasi mengikuti PO; satu PO bisa berisi beberapa baris barang.
export default function RealisasiSPK() {
  const pageSize = usePageSize();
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
      const list = await listPurchaseOrders({ page, pageSize: pageSize, search: search || undefined, ...sortParams, ...range });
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
    <div className="list-card animate-in fade-in duration-500">
      <PageTitle title="PO barang" description="Barang yang dipesan lewat PO beserta jumlah yang sudah diterima gudang."
        actions={<ExportExcellButton iconOnly onClick={handleExport} disabled={rows.length === 0} />}
      />

      <ListToolbar
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        placeholder="Cari PO"
        searchLabel="Cari PO"
        actions={<FilterToggle open={showFilter} count={activeCount} onToggle={() => setShowFilter((v) => !v)} />}
      />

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

      {!canView && <p role="alert" className="mx-4 mt-4 text-sm text-gray-500">Anda tidak memiliki izin untuk melihat PO Barang.</p>}
      {error && <p role="alert" className="mx-4 mt-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg">{error}</p>}

      <div className="overflow-x-auto">
        <DataTable<{ po: PurchaseOrder; line: PurchaseOrderLine }>
          className="min-w-300"
          pinLeft={2}
          pinRight={1}
          columns={[
            { key: "no", label: "No", width: "56px", className: "text-gray-500", render: (r) => (page - 1) * pageSize + rows.indexOf(r) + 1 },
            { key: "nomorPo", label: "Nomor PO", width: "150px", className: "font-medium text-gray-800", render: ({ po }) => po.nomorPo },
            { key: "tanggal", label: "Tanggal", sortKey: "date", render: ({ po }) => formatDate(po.tanggalPo) },
            { key: "noSpk", label: "No SPK", render: ({ line }) => line.noSpk || "-" },
            { key: "kodeBarang", label: "Kode Barang", render: ({ line }) => line.kodeBarang },
            { key: "namaBarang", label: "Nama Barang", render: ({ line }) => line.namaBarang },
            { key: "satuan", label: "Satuan", render: ({ line }) => line.satuan },
            { key: "jumlah", label: "Qty PO", align: "right", render: ({ line }) => formatAngka(line.jumlah) },
            { key: "diterima", label: "Diterima", align: "right", render: ({ line }) => formatAngka(line.qtyReceived ?? 0) },
            { key: "sisa", label: "Sisa", align: "right", render: ({ line }) => formatAngka(line.sisa ?? line.jumlah) },
            { key: "supplier", label: "Supplier", render: ({ po }) => po.supplierName },
            { key: "status", label: "Status", width: "150px", sortKey: "status", render: ({ po }) => <StatusBadge tone={STATUS_TONE[po.status] ?? "gray"}>{PO_STATUS_LABEL[po.status] ?? po.status}</StatusBadge> },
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
      <Pagination page={page} pageSize={pageSize} total={data?.total ?? 0} onPageChange={setPage} />
    </div>
  );
}
