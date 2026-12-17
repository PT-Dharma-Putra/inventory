"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, MessageSquare, X } from "lucide-react";
import { fileUrl } from "@/shared/lib/api-client";
import { useApiData } from "@/shared/lib/use-api-data";
import DataTable from "@/shared/components/DataTable";
import { Button } from "@/components/ui/button";
import Pagination from "@/shared/components/Pagination";
import { listBugReports, updateBugReport } from "@/domains/superadmin/api";
import type { BugReport, BugReportStatus } from "@/domains/superadmin/types";
import { BugStatusBadge, ScreenshotPreview } from "./BugReportParts";
import { formatDateTime } from "@/shared/lib/format-date";

// "" = Semua. The backend filters by one status per request, so each tab is one request.
const TABS: { value: BugReportStatus | ""; label: string }[] = [
  { value: "", label: "Semua" },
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
  const [status, setStatus] = useState<BugReportStatus | "">("OPEN");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<BugReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState("");
  const { data, loading, error, reload } = useApiData(
    () => listBugReports({ page, pageSize: 20, status: status || undefined }),
    `${page}|${status}`,
    "Gagal memuat laporan masalah.",
  );

  const rows = data?.rows ?? [];
  const index = selected ? rows.findIndex((r) => r.id === selected.id) : -1;
  
  const save = async (input: { status?: BugReportStatus; itNote?: string }, gagal: string) => {
    if (busy || !selected) return;
    setBusy(true);
    setSaveError("");
    try {
      // The PATCH response is the updated report. The drawer keeps it even when the tab no longer lists it.
      setSelected(await updateBugReport(selected.id, input));
      reload();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : gagal);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pb-10">
      <h1 className="mb-5 text-xl font-extrabold uppercase">LAPORAN MASALAH</h1>
      <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
        <div className="flex flex-wrap items-center gap-3 border-b border-gray-100 p-5">
          <div role="tablist" aria-label="Filter status" className="flex flex-wrap gap-2">
            {TABS.map((t) => (
              <button
                key={t.label}
                type="button"
                role="tab"
                aria-selected={status === t.value}
                onClick={() => {
                  setStatus(t.value);
                  setPage(1);
                }}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
                  status === t.value ? "bg-primary text-white shadow-sm" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <Button type="button" variant="outline" size="sm" onClick={reload} disabled={loading} className="ml-auto font-semibold">
            Muat ulang
          </Button>
        </div>
        <div className="overflow-x-auto">
          <DataTable<BugReport>
            columns={[
              {
                key: "createdAt",
                label: "Waktu",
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
                render: (r) => (
                  <>
                    {r.reporterName}
                    <br />
                    <span className="text-xs font-normal text-gray-500">{r.reporterRole}</span>
                  </>
                ),
              },
              { key: "description", label: "Deskripsi", className: "max-w-md", render: (r) => <p className="line-clamp-2 whitespace-pre-wrap">{r.description}</p> },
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
              ...(status === "" ? [{ key: "status", label: "Status", render: (r: BugReport) => <BugStatusBadge status={r.status} /> }] : []),
            ]}
            rows={rows}
            rowKey={(r) => r.id}
            onRowClick={setSelected}
            rowClassName={(r) => (r.status === "OPEN" ? "font-semibold text-gray-900" : undefined)}
            loading={loading && !data}
            empty={error ? <span role="alert" className="text-red-600">{error}</span> : "Tidak ada laporan."}
          />
        </div>
        <Pagination page={page} total={data?.total ?? 0} pageSize={20} onPageChange={setPage} />
      </div>

      {selected && (
        <DetailDrawer
          key={selected.id}
          report={selected}
          busy={busy}
          error={saveError}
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
  const closeRef = useRef<HTMLButtonElement>(null);
  const next = NEXT_STATUS[report.status];

  // Focus moves into the drawer on open. Escape is left to the screenshot preview while it is open.
  useEffect(() => {
    closeRef.current?.focus();
  }, []);
  useEffect(() => {
    if (preview) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [preview, onClose]);

  return (
    <>
      <div aria-hidden onClick={onClose} className="fixed inset-0 z-40 bg-gray-900/40 backdrop-blur-sm" />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby={`laporan-${report.id}-judul`}
        className="fixed inset-y-0 right-0 z-50 flex w-full max-w-xl flex-col bg-white shadow-2xl animate-in slide-in-from-right duration-200"
      >
        <header className="flex items-center justify-between gap-3 border-b border-gray-100 px-6 py-4">
          <h2 id={`laporan-${report.id}-judul`} className="text-lg font-bold text-gray-900">
            Detail Laporan
          </h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onPrev}
              disabled={!canPrev}
              aria-label="Laporan sebelumnya"
              className="flex h-8 w-8 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 disabled:opacity-30"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden />
            </button>
            <button
              type="button"
              onClick={onNext}
              disabled={!canNext}
              aria-label="Laporan berikutnya"
              className="flex h-8 w-8 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 disabled:opacity-30"
            >
              <ChevronRight className="h-4 w-4" aria-hidden />
            </button>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="ml-2 flex h-8 w-8 items-center justify-center rounded-full bg-gray-50 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
            >
              <X className="h-4 w-4" strokeWidth={2.5} aria-hidden />
            </button>
          </div>
        </header>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5 text-sm">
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
            <label htmlFor={`catatan-it-${report.id}`} className="mb-1.5 block font-semibold text-gray-800">
              Catatan IT
            </label>
            <textarea
              id={`catatan-it-${report.id}`}
              rows={4}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Tulis catatan untuk pelapor, misalnya penyebab atau langkah perbaikan…"
              className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
            <p className="mt-1.5 text-xs text-gray-500">Pelapor akan menerima notifikasi.</p>
          </div>
        </div>

        <footer className="border-t border-gray-100 px-6 py-4">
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
        </footer>
      </aside>
      {preview && report.screenshot && <ScreenshotPreview id={report.id} display={report.screenshot.display} onClose={() => setPreview(false)} />}
    </>
  );
}
