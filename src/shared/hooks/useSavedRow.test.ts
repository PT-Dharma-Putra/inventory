import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useSavedRow } from './useSavedRow';

describe('useSavedRow', () => {
  afterEach(() => vi.useRealTimers());

  it('menandai satu baris lalu melepasnya sendiri', () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useSavedRow());
    expect(result.current.rowClass(7)).toBeUndefined();
    act(() => result.current.flash(7));
    expect(result.current.rowClass('7')).toBe('row-saved');
    expect(result.current.rowClass(8)).toBeUndefined();
    act(() => { vi.advanceTimersByTime(5000); });
    expect(result.current.rowClass(7)).toBeUndefined();
  });
});
