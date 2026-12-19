"use client";

import { Button } from "@/components/ui/button";
import { usePageSize } from '@/shared/lib/use-page-size';
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCheck } from "lucide-react";
import Pagination from "@/shared/components/Pagination";
import { useApiData } from "@/shared/lib/use-api-data";
import { useClampPage, usePage } from "@/shared/lib/use-page";
import { listNotifications, markAllNotificationsRead, markNotificationRead } from "../api";
import { notificationDestination } from "../destination";
import type { Notification } from "../types";
import NotificationItem from "./NotificationItem";
import SelectField from '@/shared/components/SelectField';
import PageTitle from '@/shared/components/PageTitle';

export default function Notifications() {
  const pageSize = usePageSize();
  const router = useRouter();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = usePage(String(unreadOnly));
  const [marking, setMarking] = useState(false);
  const [actionError, setActionError] = useState("");
  const submitting = useRef(false);
  const { data, loading, error, reload } = useApiData(
    () => listNotifications({ page, pageSize: pageSize, ...(unreadOnly ? { unreadOnly: true } : {}) }),
    `notifications:${page}:${unreadOnly}`,
    "Gagal memuat notifikasi.",
  );
  const total = data?.total ?? 0;
  const unreadCount = data?.unreadCount ?? 0;
  useClampPage(page, total, pageSize, setPage);

  useEffect(() => {
    const onChanged = () => reload();
    window.addEventListener("notifications-changed", onChanged);
    window.addEventListener("stock-notifications-changed", onChanged);
    return () => {
      window.removeEventListener("notifications-changed", onChanged);
      window.removeEventListener("stock-notifications-changed", onChanged);
    };
  }, [reload]);

  const open = async (notification: Notification) => {
    if (submitting.current) return;
    submitting.current = true;
    setMarking(true);
    setActionError("");
    try {
      if (!notification.readAt) {
        await markNotificationRead(notification.id);
        window.dispatchEvent(new Event("notifications-changed"));
      }
      if (notification.type === "LOW_STOCK") router.push(notificationDestination(notification), { scroll: false });
      else router.push(notification.link);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Gagal menandai notifikasi.");
    } finally {
      submitting.current = false;
      setMarking(false);
    }
  };

  const markAll = async () => {
    if (submitting.current) return;
    submitting.current = true;
    setMarking(true);
    setActionError("");
    try {
      await markAllNotificationsRead();
      setPage(1);
      window.dispatchEvent(new Event("notifications-changed"));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Gagal menandai notifikasi.");
    } finally {
      submitting.current = false;
      setMarking(false);
    }
  };

  return (
    <div className="flex flex-col">
      <PageTitle title="Notifikasi" actions={
        <Button type="button" variant="outline" disabled={marking || loading || !!error || unreadCount === 0} onClick={() => void markAll()}>
          <CheckCheck aria-hidden="true" className="h-4 w-4" />Tandai semua dibaca
        </Button>
      } />
      <div className="list-card">
        <div className="flex flex-wrap items-center gap-2 border-b border-gray-100 px-4 py-2">
          <SelectField
            aria-label="Filter notifikasi"
            className="h-9 w-52"
            value={unreadOnly ? "unread" : ""}
            onValueChange={(v) => { setPage(1); setUnreadOnly(v === "unread"); setActionError(""); }}
            options={[{ value: "", label: "Semua notifikasi" }, { value: "unread", label: `Belum dibaca${unreadCount > 0 ? ` (${unreadCount})` : ""}` }]}
          />
        </div>
        {(error || actionError) && <p role="alert" className="mx-4 mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-600">{actionError || error}</p>}
        {loading && <p role="status" className="p-10 text-center text-sm text-gray-400">Memuat notifikasi...</p>}
        {!loading && !error && data?.rows.length === 0 && <p className="p-12 text-center text-sm text-gray-400">{unreadOnly ? "Tidak ada notifikasi yang belum dibaca." : "Belum ada notifikasi."}</p>}
        {!loading && !error && data?.rows.map((notification) => <NotificationItem key={notification.id} notification={notification} onOpen={(n) => void open(n)} disabled={marking} />)}
        <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />
      </div>
    </div>
  );
}
