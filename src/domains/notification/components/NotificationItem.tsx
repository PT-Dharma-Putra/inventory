import { notificationAppearance } from "../appearance";
import type { Notification } from "../types";
import { formatDateTime } from "@/shared/lib/format-date";

export default function NotificationItem({ notification: n, onOpen, compact = false, disabled = false }: {
  notification: Notification;
  onOpen: (notification: Notification) => void;
  compact?: boolean;
  disabled?: boolean;
}) {
  const appearance = notificationAppearance(n);
  const Icon = appearance.Icon;
  if (compact) {
    return (
      <button type="button" onClick={() => onOpen(n)} disabled={disabled}
        className={`relative flex w-full gap-3 border-b border-gray-100 px-4 py-2.5 text-left transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary disabled:opacity-60 ${n.readAt ? "bg-white" : "bg-primary/5"}`}>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-gray-100 text-gray-600">
          <Icon aria-hidden="true" className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs text-gray-500">{appearance.label}{appearance.source ? ` · ${appearance.source.label}` : ""}</span>
          <span className={`block truncate text-sm ${n.readAt ? "font-medium text-gray-700" : "font-semibold text-gray-900"}`}>{n.title}</span>
          <span className="block line-clamp-2 text-xs text-gray-500">{n.body}</span>
          <span className="mt-1 block text-xs text-gray-500">{formatDateTime(n.createdAt)}</span>
        </span>
        {!n.readAt && (
          <>
            <span aria-hidden="true" className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" />
            <span className="sr-only">Belum dibaca</span>
          </>
        )}
      </button>
    );
  }
  return (
    <button type="button" onClick={() => onOpen(n)} disabled={disabled}
      className={`flex w-full gap-3 border-b border-gray-100 ${compact ? "p-4" : "px-6 py-3"} text-left transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary disabled:opacity-60 ${n.readAt ? "bg-white" : "bg-slate-50/70"}`}>
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${appearance.className}`}>
        <Icon aria-hidden="true" className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="mb-1.5 flex flex-wrap items-center gap-1.5">
          <span className={`rounded px-1.5 py-0.5 text-xs font-semibold ${appearance.className}`}>{appearance.label}</span>
          {appearance.source && <span className={`rounded px-1.5 py-0.5 text-xs font-semibold ${appearance.source.className}`}>{appearance.source.label}</span>}
          {!n.readAt && <span className="ml-auto flex items-center gap-1 text-xs font-medium text-blue-600"><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-primary" />Belum dibaca</span>}
        </span>
        <span className={`block text-sm ${compact ? "truncate" : ""} ${n.readAt ? "font-medium text-gray-700" : "font-semibold text-gray-900"}`}>{n.title}</span>
        <span className={`mt-1 block text-xs leading-relaxed text-gray-500 ${compact ? "line-clamp-2" : ""}`}>{n.body}</span>
        <span className="mt-2 block text-xs text-gray-400">{formatDateTime(n.createdAt)}</span>
      </span>
    </button>
  );
}
