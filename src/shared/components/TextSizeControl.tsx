"use client";

import { useState } from 'react';
import { Button } from '@/components/ui/button';

export const TEXT_SIZE_LEVELS = {
  kecil: '85.7143%',
  normal: '100%',
  besar: '114.2857%',
} as const;

export type TextSize = keyof typeof TEXT_SIZE_LEVELS;

const STORAGE_KEY = 'textSize';

const OPTIONS: { level: TextSize; label: string; ariaLabel: string }[] = [
  { level: 'kecil', label: 'A−', ariaLabel: 'Teks kecil' },
  { level: 'normal', label: 'A', ariaLabel: 'Teks normal' },
  { level: 'besar', label: 'A+', ariaLabel: 'Teks besar' },
];

function readStored(): TextSize {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value && value in TEXT_SIZE_LEVELS ? (value as TextSize) : 'normal';
  } catch {
    return 'normal';
  }
}

export default function TextSizeControl() {
  // Lazy init: this renders only after mount (dashboard layout gates on isMounted), so localStorage is available.
  const [level, setLevel] = useState<TextSize>(readStored);

  const choose = (next: TextSize) => {
    setLevel(next);
    document.documentElement.style.setProperty('font-size', TEXT_SIZE_LEVELS[next]);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore: the choice just won't persist
    }
  };

  return (
    <div role="group" aria-label="Ukuran teks" className="mb-3 flex items-center justify-between gap-2">
      <span className="text-xs text-gray-500">Ukuran teks</span>
      <div className="flex gap-1">
        {OPTIONS.map((opt) => {
          const active = level === opt.level;
          return (
            <Button
              key={opt.level}
              type="button"
              size="sm"
              variant={active ? 'default' : 'outline'}
              aria-label={opt.ariaLabel}
              aria-pressed={active}
              onClick={() => choose(opt.level)}
            >
              {opt.label}
            </Button>
          );
        })}
      </div>
    </div>
  );
}
