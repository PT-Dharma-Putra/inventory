"use client";

import { useRef, useState, type KeyboardEvent } from 'react';
import { Button } from '@/components/ui/button';

export const TEXT_SIZE_LEVELS = {
  kecil: '85.7143%',
  normal: '100%',
  besar: '114.2857%',
} as const;

export type TextSize = keyof typeof TEXT_SIZE_LEVELS;

const storageKey = (userId: number) => `textSize:${userId}`;

const OPTIONS: { level: TextSize; label: string; ariaLabel: string }[] = [
  { level: 'kecil', label: 'A−', ariaLabel: 'Teks kecil' },
  { level: 'normal', label: 'A', ariaLabel: 'Teks normal' },
  { level: 'besar', label: 'A+', ariaLabel: 'Teks besar' },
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

const STEP: Record<string, number> = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };

export default function TextSizeControl({ userId }: { userId: number }) {
  // Lazy init: this renders only after mount (dashboard layout gates on isMounted), so localStorage is available.
  const [level, setLevel] = useState<TextSize>(() => readStored(userId));
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  const choose = (next: TextSize) => {
    setLevel(next);
    document.documentElement.style.setProperty('font-size', TEXT_SIZE_LEVELS[next]);
    try {
      localStorage.setItem(storageKey(userId), next);
    } catch {
      // ignore: the choice just won't persist
    }
  };

  // Arrow keys move and select within the group (wrapping). Stop propagation so the DropdownMenu does not take them.
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const step = STEP[event.key];
    if (!step) return;
    event.preventDefault();
    event.stopPropagation();
    const next = (index + step + OPTIONS.length) % OPTIONS.length;
    choose(OPTIONS[next].level);
    buttons.current[next]?.focus();
  };

  return (
    <div role="radiogroup" aria-label="Ukuran teks" className="flex items-center justify-between gap-2">
      <span className="text-xs text-gray-500">Ukuran teks</span>
      <div className="flex gap-1">
        {OPTIONS.map((opt, index) => {
          const active = level === opt.level;
          return (
            <Button
              key={opt.level}
              ref={(el) => {
                buttons.current[index] = el;
              }}
              type="button"
              role="radio"
              size="sm"
              variant={active ? 'default' : 'outline'}
              aria-label={opt.ariaLabel}
              aria-checked={active}
              tabIndex={active ? 0 : -1}
              onClick={() => choose(opt.level)}
              onKeyDown={(event) => onKeyDown(event, index)}
            >
              {opt.label}
            </Button>
          );
        })}
      </div>
    </div>
  );
}
