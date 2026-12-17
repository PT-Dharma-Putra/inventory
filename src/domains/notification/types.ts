// Notifikasi pengajuan edit barang keluar (diminta, disetujui, ditolak).
export const OUTBOUND_EDIT_NOTIFICATION_TYPES: readonly string[] = ["OUTBOUND_EDIT_REQUESTED", "OUTBOUND_EDIT_APPROVED", "OUTBOUND_EDIT_REJECTED"];

export interface Notification {
  id: number;
  type: string;
  sourceDomain?: string | null;
  title: string;
  body: string;
  link: string;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationPage {
  rows: Notification[];
  total: number;
  page: number;
  pageSize: number;
  unreadCount: number;
}
