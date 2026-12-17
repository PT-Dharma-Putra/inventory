"use client";

import { useState } from "react";
import { MessageSquareWarning, RefreshCw } from "lucide-react";
import { useApiData } from "@/shared/lib/use-api-data";
import DataTable from "@/shared/components/DataTable";
import { Button } from "@/components/ui/button";
import Pagination from "@/shared/components/Pagination";
import { listMyBugReports } from "@/domains/superadmin/api";
import type { BugReport } from "@/domains/superadmin/types";
import { BugStatusBadge, ScreenshotThumb } from "@/domains/superadmin/components/BugReportParts";
import LaporMasalahModal from "./LaporMasalahModal";
import { formatDateTime } from "@/shared/lib/format-date";

const PAGE_SIZE = 20;
const COLUMNS = ["Waktu", "Deskripsi", "Screenshot", "Status", "Catatan IT"];

export default function LaporanMasalahSaya() {
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [success, setSuccess] = useState("");
  const { data, loading, error, reload } = useApiData(
    () => listMyBugReports({ page, pageSize: PAGE_SIZE }),
    `laporan-saya|${page}`,
    "Gagal memuat laporan.",
  );

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
      <div className="flex flex-col justify-start mb-8 gap-2">
        <h1 className="text-xl font-bold tracking-tight text-gray-900 mb-1 uppercase">LAPORAN MASALAH</h1>
        <p className="text-gray-500 text-sm">Riwayat laporan masalah Anda dan tanggapan dari tim IT.</p>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col">
        <div className="p-5 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between gap-4">
          {success ? (
            <p role="status" className="text-sm text-green-700">
              {success}
            </p>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" onClick={reload} disabled={loading} className="font-semibold">
              <RefreshCw className="h-4 w-4" />
              Muat ulang
            </Button>
            <Button
              type="button"
              onClick={() => {
                setSuccess("");
                setOpen(true);
              }}
              className="font-semibold"
            >
              <MessageSquareWarning className="h-4 w-4" />
              Lapor Masalah
            </Button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <DataTable<BugReport>
            columns={[
              { key: "createdAt", label: COLUMNS[0], className: "whitespace-nowrap", render: (r) => formatDateTime(r.createdAt) },
              { key: "description", label: COLUMNS[1], className: "max-w-sm whitespace-pre-wrap" },
              { key: "screenshot", label: COLUMNS[2], render: (r) => <ScreenshotThumb report={r} /> },
              { key: "status", label: COLUMNS[3], render: (r) => <BugStatusBadge status={r.status} /> },
              {
                key: "itNote",
                label: COLUMNS[4],
                className: "max-w-sm",
                render: (r) =>
                  r.itNote ? (
                    <p className="whitespace-pre-wrap rounded-lg border border-primary/20 bg-primary-tint px-3 py-2 text-gray-800">{r.itNote}</p>
                  ) : (
                    <span className="text-gray-400">Belum ada catatan</span>
                  ),
              },
            ]}
            rows={error ? [] : (data?.rows ?? [])}
            rowKey={(r) => r.id}
            loading={loading}
            empty={error ? <span role="alert" className="text-red-600">{error}</span> : "Belum ada laporan"}
          />
        </div>
        <Pagination page={page} total={data?.total ?? 0} pageSize={PAGE_SIZE} onPageChange={setPage} />
      </div>

      {open && (
        <LaporMasalahModal
          onClose={() => setOpen(false)}
          onSent={() => {
            setOpen(false);
            setSuccess("Laporan terkirim. Terima kasih.");
            if (page === 1) reload();
            else setPage(1);
          }}
        />
      )}
    </div>
  );
}
