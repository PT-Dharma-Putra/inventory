"use client";

import { Button } from "@/components/ui/button";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell } from "lucide-react";
import NotificationItem from "./NotificationItem";
import { getUnreadCount, listNotifications, markAllNotificationsRead, markNotificationRead } from "../api";
import { notificationDestination } from "../destination";
import type { Notification } from "../types";

const POLL_MS = 60_000;
const TOAST_MS = 5_000;

export default function NotificationBell() {
  const router = useRouter();
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Notification[]>([]);
  const [loadingRows, setLoadingRows] = useState(false);
  const [rowsError, setRowsError] = useState("");
  // One new notification: clicking opens it (and marks it read). Several: clicking opens the list.
  const [toast, setToast] = useState<{ message: string; newest?: Notification } | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  // Last unread count seen from the server. null until the first load, which never toasts.
  const knownCount = useRef<number | null>(null);
  // Ids of the newest notifications already seen. null until the first load.
  const seenIds = useRef<Set<number> | null>(null);
  // Bumped when new notifications arrive; keys the bell and badge so their attention animation replays.
  const [ringKey, setRingKey] = useState(0);

  const refresh = useCallback(async () => {
    try {
      const { count: next } = await getUnreadCount();
      const prev = knownCount.current;
      knownCount.current = next;
      setCount(next);
      if (prev !== null && next <= prev) return;
      const page = await listNotifications({ page: 1, pageSize: 20 });
      const seen = seenIds.current ?? new Set<number>();
      seenIds.current = new Set(page.rows.map((n) => n.id));
      if (prev === null) return;
      const fresh = page.rows.filter((n) => !seen.has(n.id));
      if (fresh.length > 0) {
        window.dispatchEvent(new CustomEvent("notifications:new", { detail: { notifications: fresh } }));
        setRingKey((k) => k + 1);
      }
      const newest = page.rows[0];
      if (newest) {
        setToast(next - prev === 1 ? { message: newest.title, newest } : { message: `${next - prev} notifikasi baru` });
      }
    } catch {
      // ignore: the next poll tries again
    }
  }, []);

  useEffect(() => {
    const load = async () => {
      await refresh();
    };
    void load();
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, POLL_MS);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", refresh);
    };
  }, [refresh]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const loadRows = useCallback(async () => {
    setLoadingRows(true);
    setRowsError("");
    try {
      const page = await listNotifications({ page: 1, pageSize: 3 });
      setRows(page.rows.slice(0, 3));
      if (seenIds.current) for (const n of page.rows) seenIds.current.add(n.id);
      knownCount.current = page.unreadCount;
      setCount(page.unreadCount);
    } catch (err) {
      setRowsError(err instanceof Error ? err.message : "Gagal memuat notifikasi.");
    } finally {
      setLoadingRows(false);
    }
  }, []);

  useEffect(() => {
    const onStockChanged = () => { void refresh(); if (open) void loadRows(); };
    window.addEventListener("stock-notifications-changed", onStockChanged);
    window.addEventListener("notifications-changed", onStockChanged);
    return () => {
      window.removeEventListener("stock-notifications-changed", onStockChanged);
      window.removeEventListener("notifications-changed", onStockChanged);
    };
  }, [refresh, open, loadRows]);

  const toggle = () => {
    if (!open) void loadRows();
    setOpen(!open);
  };

  const openRow = (n: Notification) => {
    setOpen(false);
    if (!n.readAt) void markNotificationRead(n.id).then(() => window.dispatchEvent(new Event("notifications-changed"))).catch(() => {});
    if (n.type === "LOW_STOCK") router.push(notificationDestination(n), { scroll: false });
    else router.push(n.link);
  };

  const markAll = async () => {
    try {
      await markAllNotificationsRead();
      const now = new Date().toISOString();
      setRows((rs) => rs.map((r) => ({ ...r, readAt: r.readAt ?? now })));
      knownCount.current = 0;
      setCount(0);
      window.dispatchEvent(new Event("notifications-changed"));
    } catch (err) {
      setRowsError(err instanceof Error ? err.message : "Gagal menandai notifikasi.");
    }
  };

  return (
    <>
      <div ref={wrapRef} className="relative">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Notifikasi"
          aria-haspopup="true"
          aria-expanded={open}
          onClick={toggle}
          className="relative rounded-full text-gray-600"
        >
          <Bell key={`bell-${ringKey}`} className={`h-5 w-5 origin-top ${ringKey ? "motion-safe:animate-bell-ring" : ""}`} />
          {count > 0 && (
            <span key={`badge-${ringKey}`} className={`absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-xs font-bold text-white ${ringKey ? "motion-safe:animate-badge-pulse" : ""}`}>
              {count > 9 ? "9+" : count}
            </span>
          )}
        </Button>

        {open && (
          <div className="absolute right-0 max-sm:fixed max-sm:inset-x-2 max-sm:right-2 max-sm:w-auto top-full max-sm:top-14 z-30 mt-2 flex max-h-96 w-[360px] max-w-[calc(100vw-1rem)] flex-col overflow-hidden rounded-lg border border-gray-200 bg-white shadow-md">
            <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2.5">
              <span className="text-sm font-semibold text-gray-900">Notifikasi</span>
              <Button type="button" variant="ghost" size="xs" onClick={markAll} disabled={count === 0} className="font-medium text-primary hover:text-primary">
                Tandai semua dibaca
              </Button>
            </div>
            <div className="overflow-y-auto">
              {rowsError && (
                <p role="alert" className="p-4 text-center text-sm text-red-600">
                  {rowsError}
                </p>
              )}
              {!rowsError && !loadingRows && rows.length === 0 && (
                <p className="p-6 text-center text-sm text-gray-400">Belum ada notifikasi</p>
              )}
              {loadingRows && <p role="status" className="p-4 text-center text-xs text-gray-400">Memuat notifikasi...</p>}
              {!loadingRows && !rowsError && rows.map((n) => (
                <NotificationItem key={n.id} notification={n} onOpen={openRow} compact />
              ))}
            </div>
            <Link href="/dashboard/notifications" onClick={() => setOpen(false)} className="border-t border-gray-100 px-4 py-3 text-center text-xs font-semibold text-primary hover:bg-primary-tint">
              Lihat semua
            </Link>
          </div>
        )}
      </div>

      {toast &&
        createPortal(
          <div role="status" className="fixed bottom-4 right-4 z-50 max-w-sm rounded-xl bg-gray-900 text-sm text-white shadow-xl">
            <button
              type="button"
              onClick={() => {
                setToast(null);
                if (toast.newest) openRow(toast.newest);
                else if (!open) toggle();
              }}
              className="w-full px-4 py-3 text-left"
            >
              {toast.message}
            </button>
          </div>,
          document.body,
        )}
    </>
  );
}
