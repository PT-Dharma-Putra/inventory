"use client";

import { useState } from "react";
import { fileUrl } from "@/shared/lib/api-client";
import Modal from "@/shared/components/Modal";
import StatusBadge, { type BadgeTone } from "@/shared/components/StatusBadge";
import type { BugReport, BugReportStatus } from "@/domains/superadmin/types";

// Shared by the superadmin list/detail and the reporter's own list.
export const BUG_STATUS: Record<BugReportStatus, { label: string; tone: BadgeTone }> = {
  OPEN: { label: "Baru", tone: "amber" },
  DIPROSES: { label: "Diproses", tone: "blue" },
  SELESAI: { label: "Selesai", tone: "green" },
};

export function BugStatusBadge({ status }: { status: BugReportStatus }) {
  return <StatusBadge tone={BUG_STATUS[status].tone}>{BUG_STATUS[status].label}</StatusBadge>;
}

// Full-size preview in a modal. Shared by the thumbnail and the detail drawer.
export function ScreenshotPreview({ id, display, onClose }: { id: number; display: string; onClose: () => void }) {
  return (
    <Modal title="Screenshot" onClose={onClose} size="xl">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={fileUrl(display)} alt={`Screenshot laporan ${id}`} className="max-h-[70vh] w-full rounded-xl object-contain" />
    </Modal>
  );
}

// Small thumbnail; click opens the larger preview. "-" when the report has no screenshot.
export function ScreenshotThumb({ report }: { report: BugReport }) {
  const [preview, setPreview] = useState(false);
  if (!report.screenshot) return <span className="text-gray-400">-</span>;
  return (
    <>
      <button type="button" onClick={(e) => { e.stopPropagation(); setPreview(true); }} aria-label={`Lihat screenshot laporan ${report.id}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={fileUrl(report.screenshot.thumb)} alt={`Screenshot laporan ${report.id}`} className="h-12 w-12 rounded-lg border border-gray-100 object-cover" />
      </button>
      {preview && <ScreenshotPreview id={report.id} display={report.screenshot.display} onClose={() => setPreview(false)} />}
    </>
  );
}
