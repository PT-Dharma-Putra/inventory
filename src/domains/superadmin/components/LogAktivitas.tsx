"use client";

import SelectField from '@/shared/components/SelectField';
import { monthStart, todayIso } from '@/domains/inventory/date';
import { usePageSize } from '@/shared/lib/use-page-size';
import DatePicker from '@/shared/components/DatePicker';
import DataTable from "@/shared/components/DataTable";
import ListToolbar from "@/shared/components/ListToolbar";
import { useSort } from "@/shared/components/SortableTh";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import ScrollableTable from "@/shared/components/ScrollableTable";
import DetailSheet from "@/shared/components/DetailSheet";
import { useDetailParam } from "@/shared/hooks/useDetailParam";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { RotateCw } from "lucide-react";
import { useApiData } from "@/shared/lib/use-api-data";
import { usePage } from "@/shared/lib/use-page";
import Pagination from "@/shared/components/Pagination";
import StatusBadge, { type BadgeTone } from "@/shared/components/StatusBadge";
import { listAuditLogs, listAuditTables } from "@/domains/superadmin/api";
import type { AuditAction, AuditLog } from "@/domains/superadmin/types";
import { TABLE, THEAD, TH, TD } from '@/shared/components/table-styles';
import { formatDateTime } from "@/shared/lib/format-date";
import PageTitle from '@/shared/components/PageTitle';


const ACTIONS: Record<AuditAction, { label: string; tone: BadgeTone }> = {
  CREATE: { label: "Tambah", tone: "green" },
  UPDATE: { label: "Ubah", tone: "blue" },
  DELETE: { label: "Hapus", tone: "red" },
  CANCEL: { label: "Batal", tone: "amber" },
};

// Backend table names in words people use; unknown tables fall back to the raw name.
const TABLES: Record<string, string> = {
  items: "Barang",
  locations: "Lokasi",
  suppliers: "Supplier",
  item_supplier_prices: "Harga supplier",
  inbound_transactions: "Barang masuk",
  inbound_returns: "Retur barang masuk",
  outbound_transactions: "Barang keluar",
  stock_opnames: "Stock opname",
  material_requests: "Permintaan barang",
  approval_requests: "Persetujuan",
  dokubah: "Dokubah",
  dokubah_checklists: "Checklist dokubah",
  spk_internal: "SPK internal",
  spk_internal_lines: "Baris SPK internal",
  penawaran_harga: "Penawaran harga",
  purchase_mappings: "Mapping pembelian",
  purchase_orders: "Purchase order",
};

const FIELDS: Record<string, string> = {
  stock: "Stok",
  reason: "Alasan",
  name: "Nama",
  code: "Kode",
  status: "Status",
  qty: "Jumlah",
  price: "Harga",
  locationId: "Lokasi",
  supplierId: "Supplier",
  categoryId: "Kategori",
  unitId: "Satuan",
  note: "Catatan",
  notes: "Catatan",
};

export const tableLabel = (t: string) => TABLES[t] ?? t;
// camelCase / snake_case key to "Sentence case" when it has no label.
const fieldLabel = (k: string) =>
  FIELDS[k] ?? k.replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase());


function formatValue(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "number") return v.toLocaleString("id-ID");
  if (typeof v === "boolean") return v ? "Ya" : "Tidak";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

const asRecord = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : v == null ? {} : { nilai: v };

function Perubahan({ log }: { log: AuditLog }) {
  const before = asRecord(log.oldValues);
  const after = asRecord(log.newValues);
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])];
  if (keys.length === 0) return <p className="text-sm text-gray-500">Tidak ada detail nilai yang disimpan.</p>;

  return (
    <div className="overflow-hidden rounded-lg border border-gray-200">
      <table className={TABLE}>
        <thead className={THEAD}>
          <tr>
            <th className={TH}>Kolom</th>
            <th className={TH}>Sebelum</th>
            <th className={TH}>Sesudah</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {keys.map((k) => {
            const changed = JSON.stringify(before[k]) !== JSON.stringify(after[k]);
            return (
              <tr key={k} className={changed ? "bg-amber-50/60" : undefined}>
                <td className={`${TD} font-medium`}>{fieldLabel(k)}</td>
                <td className={`${TD} break-all ${changed && k in before ? "text-red-600 line-through decoration-red-300" : "text-gray-600"}`}>
                  {k in before ? formatValue(before[k]) : "—"}
                </td>
                <td className={`${TD} break-all ${changed ? "font-medium text-emerald-700" : "text-gray-600"}`}>
                  {k in after ? formatValue(after[k]) : "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function LogAktivitas() {
  const pageSize = usePageSize();
  const [tableName, setTableName] = useState("");
  const [action, setAction] = useState<AuditAction | "">("");
  const [recordId, setRecordId] = useState("");
  const [startDate, setStartDate] = useState(monthStart());
  const [endDate, setEndDate] = useState(todayIso());
  // Log yang detailnya terbuka di panel kanan (diambil dari baris daftar, tanpa panggilan API baru).
  const { detailNo: detailId, show: setDetailId } = useDetailParam();
  const [searchQuery, setSearchQuery] = useState("");
  const query = useDebouncedValue(searchQuery.trim()) || undefined;
  const { sort, toggle, params: sortParams } = useSort();
  const filterKey = [tableName, action, recordId, startDate, endDate].join("|");
  const [page, setPage] = usePage(JSON.stringify([filterKey, query, sortParams]));
  const filtered = filterKey !== "||||" || !!query;

  const { data: tables } = useApiData(listAuditTables, "audit-tables", "Gagal memuat daftar tabel.");
  const { data, loading, error, reload } = useApiData(
    () =>
      listAuditLogs({
        page,
        pageSize: pageSize,
        ...sortParams,
        search: query,
        tableName: tableName || undefined,
        action: action || undefined,
        recordId: Number(recordId) || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      }),
    `${page}|${filterKey}|${query}|${JSON.stringify(sortParams)}`,
    "Gagal memuat log aktivitas.",
  );

  const reset = () => {
    setTableName("");
    setAction("");
    setRecordId("");
    setStartDate("");
    setEndDate("");
  };

  const rows = error ? [] : (data?.rows ?? []);
  const detailIndex = detailId === null ? -1 : rows.findIndex((r) => r.id === detailId);
  const detail = detailIndex >= 0 ? rows[detailIndex] : null;
  const detailAction = detail ? (ACTIONS[detail.action] ?? { label: detail.action, tone: "gray" as const }) : null;

  const field =
    "h-10 rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-800 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20";
  const label = "flex flex-col gap-1.5 text-xs font-medium text-gray-500";

  return (
    <div className="list-card">
      <PageTitle title="Log aktivitas" />
      <ListToolbar searchValue={searchQuery} onSearchChange={setSearchQuery} placeholder="Cari pengguna, data, atau IP" searchLabel="Cari log aktivitas" />

      <div className="flex flex-wrap items-end gap-3 border-b border-gray-100 px-4 py-3">
        <label className={label}>
          Data
          <SelectField aria-label="Data" value={tableName} onValueChange={setTableName} className="min-w-44 h-9 bg-white" options={[{ value: "", label: "Semua data" }, ...(tables?.map((t) => ({ value: t, label: tableLabel(t) })).sort((a, b) => a.label.localeCompare(b.label, "id")) ?? [])]} />
        </label>
        <label className={label}>
          Aksi
          <SelectField aria-label="Aksi" value={action} onValueChange={(v) => setAction(v as typeof action)} className="min-w-32 h-9 bg-white" options={[{ value: "", label: "Semua aksi" }, ...Object.entries(ACTIONS).map(([value, a]) => ({ value, label: a.label }))]} />
        </label>
        <label className={label}>
          ID data
          <input
            inputMode="numeric"
            placeholder="mis. 42"
            value={recordId}
            onChange={(e) => setRecordId(e.target.value.replace(/\D/g, ""))}
            className={`${field} h-9 w-28`}
          />
        </label>
        <label className={label}>
          Dari tanggal
          <DatePicker value={startDate} max={endDate} onChange={setStartDate} />
        </label>
        <label className={label}>
          Sampai tanggal
          <DatePicker value={endDate} min={startDate} onChange={setEndDate} />
        </label>
        {filtered && (
          <Button type="button" variant="ghost" onClick={reset} className="h-9 px-2 text-gray-500 hover:text-gray-800">
            Hapus filter
          </Button>
        )}
        <Button type="button" variant="ghost" size="icon" onClick={reload} disabled={loading} aria-label="Muat ulang" title="Muat ulang" className="ml-auto size-9">
          <RotateCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
        </Button>
      </div>

      <ScrollableTable ariaLabel="Tabel log aktivitas" reserve={80}>
        <DataTable<AuditLog>
          stickyHeader
          sort={sort}
          onSort={toggle}
          columns={[
            { key: "createdAt", label: "Waktu", sortKey: "createdAt", className: "whitespace-nowrap font-medium text-gray-800", render: (r) => formatDateTime(r.createdAt) },
            {
              key: "username",
              label: "Pengguna",
              sortKey: "username",
              render: (r) => (
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-tint text-xs font-semibold uppercase text-primary">
                    {(r.username ?? "?").slice(0, 1)}
                  </span>
                  <span className="font-medium text-gray-800">{r.username ?? "Pengguna terhapus"}</span>
                </div>
              ),
            },
            {
              key: "action",
              label: "Aksi",
              sortKey: "action",
              render: (r) => {
                const a = ACTIONS[r.action] ?? { label: r.action, tone: "gray" as const };
                return <StatusBadge tone={a.tone}>{a.label}</StatusBadge>;
              },
            },
            {
              key: "tableName",
              label: "Data", sortKey: "tableName", grow: true,
              render: (r) => (
                <span className="font-medium text-gray-800">
                  {tableLabel(r.tableName)} <span className="font-normal text-gray-400">#{r.recordId}</span>
                </span>
              ),
            },
          ]}
          rows={rows}
          rowKey={(r) => r.id}
          onRowClick={(r) => setDetailId(r.id)}
          rowClassName={(r) => (r.id === detailId ? "bg-primary-tint [--pin-bg:var(--primary-tint)] shadow-[inset_3px_0_0_var(--primary)]" : undefined)}
          loading={loading}
          empty={error ? <span role="alert" className="text-red-600">{error}</span> : filtered ? "Tidak ada log yang cocok dengan filter." : "Belum ada log."}
        />
      </ScrollableTable>
      <Pagination page={page} total={data?.total ?? 0} pageSize={pageSize} onPageChange={setPage} />

      {detail && detailAction && (
        <DetailSheet
          open
          onOpenChange={(open) => { if (!open) setDetailId(null); }}
          title={`${tableLabel(detail.tableName)} #${detail.recordId}`}
          subtitle={`${detail.username ?? "Pengguna terhapus"} · ${formatDateTime(detail.createdAt)}`}
          position={{ index: detailIndex, total: rows.length }}
          onPrev={detailIndex > 0 ? () => setDetailId(rows[detailIndex - 1].id) : undefined}
          onNext={detailIndex < rows.length - 1 ? () => setDetailId(rows[detailIndex + 1].id) : undefined}
          width="w-full sm:max-w-xl"
        >
          <div className="mb-4"><StatusBadge tone={detailAction.tone}>{detailAction.label}</StatusBadge></div>
          <Perubahan log={detail} />
        </DetailSheet>
      )}
    </div>
  );
}
