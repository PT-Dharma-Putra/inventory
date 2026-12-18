import { formatDate, formatDateTime } from '@/shared/lib/format-date';

const pad = (n: number | string) => String(n).padStart(2, '0');

// Local calendar date (en-CA formats as YYYY-MM-DD); toISOString would give the UTC date.
export const todayIso = () => new Date().toLocaleDateString('en-CA');

// Local first day of the current month, YYYY-MM-01.
export const monthStart = () => {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`;
};

// Business date (date-only column) plus the time it was recorded (createdAt, UTC from the API).
export const displayDateTime = (date: string, createdAt: string) => {
  const waktu = formatDateTime(createdAt);
  return waktu === '-' ? formatDate(date) : `${formatDate(date)} ${waktu.slice(11)}`;
};

// Turn the Tgl/Bulan/Tahun selects into the API's startDate/endDate range.
export function toDateRange(day: string, month: string, year: string) {
  if (!day && !month && !year) return {};
  const y = year || String(new Date().getFullYear());
  if (!month) return { startDate: `${y}-01-01`, endDate: `${y}-12-31` };
  const m = pad(month);
  if (day) return { startDate: `${y}-${m}-${pad(day)}`, endDate: `${y}-${m}-${pad(day)}` };
  const last = new Date(Number(y), Number(m), 0).getDate();
  return { startDate: `${y}-${m}-01`, endDate: `${y}-${m}-${pad(last)}` };
}

// Bawaan filter daftar transaksi: bulan berjalan (pengguna bisa mengganti atau mengosongkannya untuk semua tanggal).
export const currentMonthFilter = () => {
  const now = new Date();
  return { month: pad(now.getMonth() + 1), year: String(now.getFullYear()) };
};
