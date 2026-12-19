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
      className={`flex w-full items-center gap-3 border-b border-gray-100 px-4 py-2.5 text-left transition-colors hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary disabled:opacity-60 ${n.readAt ? "" : "bg-primary/5"}`}>
      <span title={appearance.label} className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${appearance.className}`}>
        <Icon aria-hidden="true" className="size-4" />
        <span className="sr-only">{appearance.label}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline gap-x-2 text-sm">
          <span className={n.readAt ? "font-medium text-gray-700" : "font-semibold text-gray-900"}>{n.title}</span>
          {appearance.source && <span className="text-xs text-gray-500">{appearance.source.label}</span>}
        </span>
        <span className="mt-0.5 block break-words text-sm text-gray-500">{n.body}</span>
        <span className="mt-0.5 block text-xs text-gray-500 sm:hidden">{formatDateTime(n.createdAt)}</span>
      </span>
      <span className="hidden shrink-0 text-xs text-gray-500 sm:block">{formatDateTime(n.createdAt)}</span>
      <span className="flex w-2 shrink-0">
        {!n.readAt && <><span aria-hidden="true" className="size-2 rounded-full bg-primary" /><span className="sr-only">Belum dibaca</span></>}
      </span>
    </button>
  );
}
