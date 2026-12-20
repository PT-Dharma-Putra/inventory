"use client";

import { useState } from 'react';
import SegmentedControl from './SegmentedControl';

export const TEXT_SIZE_LEVELS = {
  kecil: '85.7143%',
  normal: '100%',
  besar: '114.2857%',
} as const;

export type TextSize = keyof typeof TEXT_SIZE_LEVELS;

const storageKey = (userId: number) => `textSize:${userId}`;

const OPTIONS: { value: TextSize; label: string; ariaLabel: string }[] = [
  { value: 'kecil', label: 'A−', ariaLabel: 'Teks kecil' },
  { value: 'normal', label: 'A', ariaLabel: 'Teks normal' },
  { value: 'besar', label: 'A+', ariaLabel: 'Teks besar' },
];

function readStored(userId: number): TextSize {
  try {
    const value = localStorage.getItem(storageKey(userId));
    return value && value in TEXT_SIZE_LEVELS ? (value as TextSize) : 'normal';
  } catch {
    return 'normal';
  }
}

/** Apply the saved size of this user to the page (call when the dashboard mounts). */
export function applyStoredTextSize(userId: number) {
  document.documentElement.style.setProperty('font-size', TEXT_SIZE_LEVELS[readStored(userId)]);
}

export function resetTextSize() {
  document.documentElement.style.removeProperty('font-size');
}

export default function TextSizeControl({ userId }: { userId: number }) {
  // Lazy init: this renders only after mount (dashboard layout gates on isMounted), so localStorage is available.
  const [level, setLevel] = useState<TextSize>(() => readStored(userId));

  const choose = (next: TextSize) => {
    setLevel(next);
    document.documentElement.style.setProperty('font-size', TEXT_SIZE_LEVELS[next]);
    try {
      localStorage.setItem(storageKey(userId), next);
    } catch {
      // ignore: the choice just won't persist
    }
  };

  return <SegmentedControl label="Ukuran teks" options={OPTIONS} value={level} onChange={choose} />;
}
