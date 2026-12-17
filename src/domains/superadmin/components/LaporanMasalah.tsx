"use client";

import { useState } from "react";
import { fileUrl } from "@/shared/lib/api-client";
import { useApiData } from "@/shared/lib/use-api-data";
import Modal from "@/shared/components/Modal";
import Pagination from "@/shared/components/Pagination";
import { listBugReports, updateBugReport } from "@/domains/superadmin/api";
import type { BugReport, BugReportStatus } from "@/domains/superadmin/types";
import { waktuEdit } from "@/domains/inventory/components/RiwayatEditBarangKeluar";
import { BugStatusBadge, ScreenshotThumb } from "./BugReportParts";

// "" = Semua; the rest map to the backend status values.
const FILTERS: { value: BugReportStatus | ""; label: string }[] = [
  { value: "", label: "Semua" },
  { value: "OPEN", label: "Baru" },
  { value: "DIPROSES", label: "Diproses" },
  { value: "SELESAI", label: "Selesai" },
];

// One-click status change in the detail modal.
const NEXT_STATUS: Partial<Record<BugReportStatus, { status: BugReportStatus; label: string }>> = {
  OPEN: { status: "DIPROSES", label: "Proses" },
  DIPROSES: { status: "SELESAI", label: "Selesai" },
};

export default function LaporanMasalah() {
  const [status, setStatus] = useState<BugReportStatus | "">("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const { data, loading, error, reload } = useApiData(
    () => listBugReports({ page, pageSize: 20, status: status || undefined }),
    `${page}|${status}`,
    "Gagal memuat laporan masalah.",
  );

  const selected = data?.rows.find((r) => r.id === selectedId) ?? null;

  const act = async (id: number, input: { status?: BugReportStatus; itNote?: string }, gagal: string) => {
    if (busy) return;
    setBusy(true);
    setActionError("");
    try {
      await updateBugReport(id, input);
      reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : gagal);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pb-10">
      <h1 className="mb-5 text-xl font-extrabold uppercase">LAPORAN MASALAH</h1>
      {actionError && (
        <p role="alert" className="mb-4 text-sm text-red-600">
          {actionError}
        </p>
      )}
      <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
        <div className="flex flex-wrap items-center gap-3 border-b border-gray-100 p-5">
          <div role="tablist" aria-label="Filter status" className="flex flex-wrap gap-2">
            {FILTERS.map((f) => (
              <button
                key={f.label}
                type="button"
                role="tab"
                aria-selected={status === f.value}
                onClick={() => {
                  setStatus(f.value);
                  setPage(1);
                }}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
                  status === f.value ? "bg-indigo-600 text-white shadow-sm shadow-indigo-200" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={reload}
            disabled={loading}
            className="ml-auto rounded-lg border border-indigo-200 px-3 py-1.5 text-sm font-semibold text-indigo-600 hover:bg-indigo-50 disabled:opacity-50"
          >
            Muat ulang
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-gray-500">
              <tr>
                {["Waktu", "Pelapor", "Deskripsi", "Screenshot", "Status", "Catatan IT", "Aksi"].map((label) => (
                  <th key={label} className="px-5 py-4">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-gray-400">
                    Memuat laporan...
                  </td>
                </tr>
              )}
              {!loading && error && (
                <tr>
                  <td role="alert" colSpan={7} className="p-8 text-center text-red-600">
                    {error}
                  </td>
                </tr>
              )}
              {!loading &&
                !error &&
                data?.rows.map((r: BugReport) => (
                  <tr
                    key={r.id}
                    onClick={(e) => {
                      // Clicks inside the screenshot preview (rendered inside this row) must not open the detail
                      if ((e.target as HTMLElement).closest("[data-row-click-ignore]")) return;
                      setSelectedId(r.id);
                    }}
                    className="cursor-pointer hover:bg-indigo-50/40"
                  >
                    <td className="px-5 py-4 whitespace-nowrap">{waktuEdit(r.createdAt)} WIB</td>
                    <td className="px-5 py-4">
                      {r.reporterName}
                      <br />
                      <span className="text-xs text-gray-500">{r.reporterRole}</span>
                    </td>
                    <td className="px-5 py-4 max-w-sm">
                      <p className="line-clamp-2 whitespace-pre-wrap">{r.description}</p>
                    </td>
                    <td className="px-5 py-4">
                      <ScreenshotThumb report={r} />
                    </td>
                    <td className="px-5 py-4">
                      <BugStatusBadge status={r.status} />
                    </td>
                    <td className="px-5 py-4 max-w-xs">
                      {r.itNote ? <p className="line-clamp-2 whitespace-pre-wrap">{r.itNote}</p> : <span className="text-gray-400">-</span>}
                    </td>
                    <td className="px-5 py-4">
                      <button
                        type="button"
                        onClick={() => setSelectedId(r.id)}
                        className="rounded-lg border border-indigo-200 px-3 py-1.5 text-xs font-semibold text-indigo-600 hover:bg-indigo-50"
                      >
                        Tinjau
                      </button>
                    </td>
                  </tr>
                ))}
              {!loading && !error && data?.rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-gray-400">
                    Tidak ada laporan.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pagination page={page} total={data?.total ?? 0} pageSize={20} onPageChange={setPage} />
      </div>

      {selected && (
        <DetailLaporan
          key={selected.id}
          report={selected}
          busy={busy}
          onClose={() => setSelectedId(null)}
          onSaveNote={(note) => act(selected.id, { itNote: note }, "Gagal menyimpan catatan.")}
          onNext={(next) => act(selected.id, { status: next }, "Gagal mengubah status laporan.")}
        />
      )}
    </div>
  );
}

function DetailLaporan({
  report,
  busy,
  onClose,
  onSaveNote,
  onNext,
}: {
  report: BugReport;
  busy: boolean;
  onClose: () => void;
  onSaveNote: (note: string) => void;
  onNext: (status: BugReportStatus) => void;
}) {
  const [note, setNote] = useState(report.itNote ?? "");
  const next = NEXT_STATUS[report.status];

  return (
    <Modal
      title="Detail Laporan"
      onClose={onClose}
      size="lg"
      footer={
        next && (
          <button
            type="button"
            disabled={busy}
            onClick={() => onNext(next.status)}
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-200 hover:bg-indigo-700 disabled:opacity-50"
          >
            {next.label}
          </button>
        )
      }
    >
      <div className="space-y-5 text-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-semibold text-gray-900">{report.reporterName}</p>
            <p className="text-xs text-gray-500">{report.reporterRole}</p>
            <p className="mt-1 text-xs text-gray-500">{waktuEdit(report.createdAt)} WIB</p>
          </div>
          <BugStatusBadge status={report.status} />
        </div>

        <div>
          <p className="mb-1.5 font-semibold text-gray-800">Deskripsi</p>
          <p className="whitespace-pre-wrap rounded-xl bg-gray-50 px-4 py-3 text-gray-700">{report.description}</p>
        </div>

        {report.screenshot && (
          <a href={fileUrl(report.screenshot.display)} target="_blank" rel="noopener noreferrer" className="block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={fileUrl(report.screenshot.display)} alt={`Screenshot laporan ${report.id}`} className="max-h-96 w-full rounded-xl border border-gray-100 object-contain" />
          </a>
        )}

        <div>
          <label htmlFor={`catatan-it-${report.id}`} className="mb-1.5 block font-semibold text-gray-800">
            Catatan IT
          </label>
          <textarea
            id={`catatan-it-${report.id}`}
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
          <div className="mt-2 flex justify-end">
            <button
              type="button"
              disabled={busy}
              onClick={() => onSaveNote(note)}
              className="rounded-lg border border-indigo-200 px-4 py-2 text-xs font-semibold text-indigo-600 hover:bg-indigo-50 disabled:opacity-50"
            >
              Simpan
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
