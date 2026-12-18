import { formatDateTime } from "@/shared/lib/format-date";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

// "5 menit lalu", "kemarin", "12 Des 2026"; null/invalid becomes "Belum pernah". Calendar days follow the browser clock.
export function relativeTime(value: string | null | undefined, now: Date = new Date()): string {
  if (!value) return "Belum pernah";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Belum pernah";
  const min = Math.floor((now.getTime() - d.getTime()) / 60000);
  if (min < 1) return "baru saja";
  if (min < 60) return `${min} menit lalu`;
  if (min < 1440) return `${Math.floor(min / 60)} jam lalu`;
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((startOf(now) - startOf(d)) / 86400000);
  if (days === 1) return "kemarin";
  if (days < 7) return `${days} hari lalu`;
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export const lastActiveTitle = (value: string | null | undefined) => (value ? formatDateTime(value) : "Akun ini belum pernah masuk");
