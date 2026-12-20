"use client";

import { LABEL, TEXTAREA } from '@/shared/components/form-styles';
import { useState } from "react";
import { useUrlFilter } from '@/shared/hooks/useUrlFilter';
import { usePageSize } from '@/shared/lib/use-page-size';
import { MessageSquare, RotateCw } from "lucide-react";
import { fileUrl } from "@/shared/lib/api-client";
import { useApiData } from "@/shared/lib/use-api-data";
import DataTable from "@/shared/components/DataTable";
import ScrollableTable from "@/shared/components/ScrollableTable";
import { Button } from "@/components/ui/button";
import DetailSheet from "@/shared/components/DetailSheet";
import Pagination from "@/shared/components/Pagination";
import { listBugReports, updateBugReport } from "@/domains/superadmin/api";
import type { BugReport, BugReportStatus } from "@/domains/superadmin/types";
import { BugStatusBadge, ScreenshotPreview } from "./BugReportParts";
import { formatDateTime } from "@/shared/lib/format-date";
import { useDetailParam } from "@/shared/hooks/useDetailParam";
import SelectField from "@/shared/components/SelectField";
import ListToolbar from "@/shared/components/ListToolbar";
import { useSort } from "@/shared/components/SortableTh";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import { usePage } from "@/shared/lib/use-page";
import PageTitle from '@/shared/components/PageTitle';

// "" = Semua. The backend filters by one status per request, so each choice is one request.
const STATUS_OPTIONS: { value: BugReportStatus | ""; label: string }[] = [
  { value: "", label: "Semua status" },
  { value: "OPEN", label: "Baru" },
  { value: "DIPROSES", label: "Diproses" },
  { value: "SELESAI", label: "Selesai" },
];

// Primary drawer action: saves the note together with the status change.
const NEXT_STATUS: Partial<Record<BugReportStatus, { status: BugReportStatus; label: string }>> = {
  OPEN: { status: "DIPROSES", label: "Simpan & Proses" },
  DIPROSES: { status: "SELESAI", label: "Simpan & Selesai" },
};

export default function LaporanMasalah() {
  const pageSize = usePageSize();
  const [status, setStatus] = useUrlFilter<BugReportStatus>("status", ["OPEN", "DIPROSES", "SELESAI"], "OPEN");
  const [searchQuery, setSearchQuery] = useState("");
  const query = useDebouncedValue(searchQuery.trim()) || undefined;
  const { sort, toggle, params: sortParams } = useSort();
  const key = JSON.stringify([status, query, sortParams]);
  const [page, setPage] = usePage(key);
  const { detailNo, show } = useDetailParam();
  // Hasil PATCH terakhir: laporan tetap tampil di panel walau filter status tidak lagi memuatnya.
  const [saved, setSaved] = useState<BugReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState("");
  const { data, loading, error, reload } = useApiData(
    () => listBugReports({ page, pageSize, ...sortParams, search: query, status: status || undefined }),
    `${page}|${key}`,
    "Gagal memuat laporan masalah.",
  );

  const rows = data?.rows ?? [];
  const selected = saved?.id === detailNo ? saved : rows.find((r) => r.id === detailNo) ?? null;
  const setSelected = (r: BugReport | null) => { setSaved(null); show(r?.id ?? null); };
  const index = selected ? rows.findIndex((r) => r.id === selected.id) : -1;
  
  const save = async (input: { status?: BugReportStatus; itNote?: string }, gagal: string) => {
    if (busy || !selected) return;
    setBusy(true);
    setSaveError("");
    try {
      // The PATCH response is the updated report. The drawer keeps it even when the filter no longer lists it.
      setSaved(await updateBugReport(selected.id, input));
      reload();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : gagal);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col">
      <PageTitle title="Laporan masalah" />
      <div className="list-card">
        <ListToolbar searchValue={searchQuery} onSearchChange={setSearchQuery} placeholder="Cari deskripsi, pelapor, atau catatan IT" searchLabel="Cari laporan masalah" />
        <div className="flex flex-wrap items-center gap-2 border-b border-gray-100 px-4 py-2">
          <SelectField
            aria-label="Filter status"
            className="h-9 w-44"
            value={status}
            onValueChange={(v) => {
              setStatus(v as BugReportStatus | "");
              setPage(1);
            }}
            options={STATUS_OPTIONS}
          />
          <Button type="button" variant="ghost" size="icon" onClick={reload} disabled={loading} aria-label="Muat ulang" title="Muat ulang" className="ml-auto size-9">
            <RotateCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
        <ScrollableTable ariaLabel="Tabel laporan masalah" reserve={80}>
          <DataTable<BugReport>
            stickyHeader
            sort={sort}
            onSort={toggle}
            columns={[
              {
                key: "createdAt",
                label: "Waktu",
                sortKey: "createdAt",
                className: "whitespace-nowrap",
                render: (r) => (
                  <span className="flex items-center gap-2">
                    {r.status === "OPEN" && <span aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-amber-500" />}
                    {formatDateTime(r.createdAt)}
                  </span>
                ),
              },
              {
                key: "reporter",
                label: "Pelapor",
                sortKey: "reporterName",
                render: (r) => (
                  <>
                    {r.reporterName}
                    <br />
                    <span className="text-xs font-normal text-gray-500">{r.reporterRole}</span>
                  </>
                ),
              },
              { key: "description", label: "Deskripsi", grow: true, className: "min-w-64 whitespace-normal", render: (r) => <p className="line-clamp-2 whitespace-pre-wrap break-words">{r.description}</p> },
              {
                key: "attachment",
                label: "Lampiran",
                render: (r) => (
                  <div className="flex items-center gap-3 text-gray-400">
                    {r.screenshot && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={fileUrl(r.screenshot.thumb)}
                        alt={`Screenshot laporan ${r.id}`}
                        className="h-12 w-16 shrink-0 rounded-lg border border-gray-100 object-cover"
                      />
                    )}
                    {r.itNote && (
                      <span className="text-primary" title="Ada catatan IT">
                        <MessageSquare className="h-4 w-4" aria-hidden />
                        <span className="sr-only">Ada catatan IT</span>
                      </span>
                    )}
                    {!r.screenshot && !r.itNote && <span aria-hidden>-</span>}
                  </div>
                ),
              },
              ...(status === "" ? [{ key: "status", label: "Status", sortKey: "status", render: (r: BugReport) => <BugStatusBadge status={r.status} /> }] : []),
            ]}
            rows={rows}
            rowKey={(r) => r.id}
            onRowClick={setSelected}
            rowClassName={(r) => `${r.status === "OPEN" ? "font-medium text-gray-800" : ""} ${r.id === selected?.id ? "bg-primary-tint [--pin-bg:var(--primary-tint)] shadow-[inset_3px_0_0_var(--primary)]" : ""}`}
            loading={loading && !data}
            empty={error ? <span role="alert" className="text-red-600">{error}</span> : "Tidak ada laporan."}
          />
        </ScrollableTable>
        <Pagination page={page} total={data?.total ?? 0} pageSize={pageSize} onPageChange={setPage} />
      </div>

      {selected && (
        <DetailDrawer
          key={selected.id}
          report={selected}
          busy={busy}
          error={saveError}
          index={index}
          total={rows.length}
          canPrev={index > 0}
          canNext={index >= 0 && index < rows.length - 1}
          onPrev={() => setSelected(rows[index - 1])}
          onNext={() => setSelected(rows[index + 1])}
          onClose={() => setSelected(null)}
          onSaveNote={(note) => save({ itNote: note }, "Gagal menyimpan catatan.")}
          onSaveNext={(next, note) => save({ status: next, itNote: note }, "Gagal menyimpan laporan.")}
        />
      )}
    </div>
  );
}

function DetailDrawer({
  report,
  busy,
  error,
  index,
  total,
  canPrev,
  canNext,
  onPrev,
  onNext,
  onClose,
  onSaveNote,
  onSaveNext,
}: {
  report: BugReport;
  busy: boolean;
  error: string;
  index: number;
  total: number;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
  onSaveNote: (note: string) => void;
  onSaveNext: (status: BugReportStatus, note: string) => void;
}) {
  const [note, setNote] = useState(report.itNote ?? "");
  const [preview, setPreview] = useState(false);
  const next = NEXT_STATUS[report.status];

  return (
    <>
      {/* Escape and outside clicks belong to the screenshot preview while it is open. */}
      <DetailSheet
        open
        onOpenChange={(open) => { if (!open && !preview) onClose(); }}
        title="Detail laporan"
        position={index >= 0 ? { index, total } : undefined}
        onPrev={canPrev ? onPrev : undefined}
        onNext={canNext ? onNext : undefined}
        width="w-full sm:max-w-xl"
        footer={
          <>
            {error && (
              <p role="alert" className="mb-3 text-sm text-red-600">
                {error}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-3">
              <Button type="button" variant="outline" disabled={busy} onClick={() => onSaveNote(note)} className="font-semibold">
                Simpan catatan
              </Button>
              {next && (
                <Button type="button" disabled={busy} onClick={() => onSaveNext(next.status, note)} className="font-semibold">
                  {next.label}
                </Button>
              )}
            </div>
          </>
        }
      >
        <div className="space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-semibold text-gray-900">{report.reporterName}</p>
              <p className="text-xs text-gray-500">{report.reporterRole}</p>
              <p className="mt-1 text-xs text-gray-500">{formatDateTime(report.createdAt)}</p>
            </div>
            <BugStatusBadge status={report.status} />
          </div>

          <div>
            <p className="mb-1.5 font-semibold text-gray-800">Deskripsi</p>
            <p className="whitespace-pre-wrap rounded-xl bg-gray-50 px-4 py-3 text-gray-700">{report.description}</p>
          </div>

          {report.screenshot && (
            <div>
              <p className="mb-1.5 font-semibold text-gray-800">Screenshot</p>
              <button type="button" onClick={() => setPreview(true)} aria-label="Perbesar screenshot" className="block w-full">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={fileUrl(report.screenshot.display)} alt={`Screenshot laporan ${report.id}`} className="max-h-80 w-full rounded-xl border border-gray-100 object-contain" />
              </button>
            </div>
          )}

          <div>
            <label htmlFor={`catatan-it-${report.id}`} className={LABEL}>
              Catatan IT
            </label>
            <textarea
              id={`catatan-it-${report.id}`}
              rows={4}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Tulis catatan untuk pelapor, misalnya penyebab atau langkah perbaikan…"
              className={TEXTAREA}
            />
            <p className="mt-1.5 text-xs text-gray-500">Pelapor akan menerima notifikasi.</p>
          </div>
        </div>
      </DetailSheet>
      {preview && report.screenshot && <ScreenshotPreview id={report.id} display={report.screenshot.display} onClose={() => setPreview(false)} />}
    </>
  );
}
