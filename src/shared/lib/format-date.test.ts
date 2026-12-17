import { expect, it } from 'vitest';
import { formatDate, formatDateTime } from './format-date';

it('formatDate prints dd/MM/yyyy and never shifts a yyyy-mm-dd date', () => {
  expect(formatDate('2026-12-17')).toBe('17/12/2026');
  expect(formatDate('2026-01-01')).toBe('01/01/2026');
  // 23:30 UTC is already the next day in Jakarta
  expect(formatDate('2026-12-17T23:30:00Z')).toBe('18/12/2026');
  expect(formatDate(new Date('2026-12-17T00:00:00Z'))).toBe('17/12/2026');
});

it('formatDate and formatDateTime fall back to "-" for null, empty or invalid input', () => {
  for (const v of [null, undefined, '', 'bukan tanggal', new Date('x')]) {
    expect(formatDate(v)).toBe('-');
    expect(formatDateTime(v)).toBe('-');
  }
});

it('formatDateTime prints 24h time in Jakarta without seconds, followed by WIB', () => {
  expect(formatDateTime('2026-12-17T03:23:45Z')).toBe('17/12/2026 10:23 WIB');
  expect(formatDateTime('2026-12-16T17:05:00Z')).toBe('17/12/2026 00:05 WIB');
});
