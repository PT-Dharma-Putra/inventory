"use client";

import { useState } from "react";
import { usePageSize } from '@/shared/lib/use-page-size';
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
import ListToolbar from "@/shared/components/ListToolbar";
import { useSort } from "@/shared/components/SortableTh";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import { usePage } from "@/shared/lib/use-page";
import PageTitle from '@/shared/components/PageTitle';

const COLUMNS = ["Waktu", "Deskripsi", "Screenshot", "Status", "Catatan IT"];

export default function LaporanMasalahSaya() {
  const pageSize = usePageSize();
  const [searchQuery, setSearchQuery] = useState("");
  const query = useDebouncedValue(searchQuery.trim()) || undefined;
  const { sort, toggle, params: sortParams } = useSort();
  const key = JSON.stringify([query, sortParams]);
  const [page, setPage] = usePage(key);
  const [open, setOpen] = useState(false);
  const [success, setSuccess] = useState("");
  const { data, loading, error, reload } = useApiData(
    () => listMyBugReports({ page, pageSize: pageSize, ...sortParams, search: query }),
    `laporan-saya|${key}|${page}`,
    "Gagal memuat laporan.",
  );

  return (
    <div className="list-card">
      <PageTitle title="Laporan masalah"
        actions={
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
        }
      />

      <ListToolbar searchValue={searchQuery} onSearchChange={setSearchQuery} placeholder="Cari deskripsi, catatan IT, atau status" searchLabel="Cari laporan saya" />
      <div className="flex items-center justify-between gap-4 border-b border-gray-100 px-4 py-3">
        {success ? (
          <p role="status" className="text-sm text-green-700">
            {success}
          </p>
        ) : (
          <span />
        )}
        <Button type="button" variant="outline" onClick={reload} disabled={loading} className="h-9 font-semibold">
          <RefreshCw className="h-4 w-4" />
          Muat ulang
        </Button>
      </div>
        <div className="overflow-x-auto">
          <DataTable<BugReport>
            sort={sort}
            onSort={toggle}
            columns={[
              { key: "createdAt", label: COLUMNS[0], sortKey: "createdAt", className: "whitespace-nowrap", render: (r) => formatDateTime(r.createdAt) },
              { key: "description", label: COLUMNS[1], grow: true, className: "max-w-sm whitespace-pre-wrap" },
              { key: "screenshot", label: COLUMNS[2], render: (r) => <ScreenshotThumb report={r} /> },
              { key: "status", label: COLUMNS[3], sortKey: "status", render: (r) => <BugStatusBadge status={r.status} /> },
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
        <Pagination page={page} total={data?.total ?? 0} pageSize={pageSize} onPageChange={setPage} />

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
