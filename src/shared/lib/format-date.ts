// One display format for the whole app: dd/MM/yyyy, and dd/MM/yyyy HH:mm WIB for timestamps.
// Everything is shown on the Jakarta (WIB) calendar, same as the backend's business time.
const TZ = "Asia/Jakarta";
const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

const dateParts = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric" });
const timeParts = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

const toValidDate = (value: string | Date | null | undefined) => {
  if (value == null) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const pick = (parts: Intl.DateTimeFormatPart[]) => Object.fromEntries(parts.map((p) => [p.type, p.value]));

// yyyy-mm-dd is a calendar date already, so it is reordered as text and never goes through Date.
export function formatDate(value: string | Date | null | undefined): string {
  if (typeof value === "string" && DATE_ONLY.test(value)) {
    const [, y, m, d] = value.match(DATE_ONLY)!;
    return `${d}/${m}/${y}`;
  }
  const date = toValidDate(value);
  if (!date) return "-";
  const p = pick(dateParts.formatToParts(date));
  return `${p.day}/${p.month}/${p.year}`;
}

export function formatDateTime(value: string | Date | null | undefined): string {
  const date = toValidDate(value);
  if (!date) return "-";
  const p = pick(timeParts.formatToParts(date));
  return `${formatDate(date)} ${p.hour}:${p.minute} WIB`;
}
