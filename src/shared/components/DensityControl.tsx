"use client";

import { useRef, useState, type KeyboardEvent } from 'react';
import { Button } from '@/components/ui/button';

export const DENSITY_LEVELS = ['padat', 'normal', 'lega'] as const;

export type Density = (typeof DENSITY_LEVELS)[number];

const storageKey = (userId: number) => `density:${userId}`;

const OPTIONS: { level: Density; label: string }[] = [
  { level: 'padat', label: 'Padat' },
  { level: 'normal', label: 'Normal' },
  { level: 'lega', label: 'Lega' },
];

function readStored(userId: number): Density {
  try {
    const value = localStorage.getItem(storageKey(userId)) as Density | null;
    return value && DENSITY_LEVELS.includes(value) ? value : 'normal';
  } catch {
    return 'normal';
  }
}

// Normal = tanpa atribut (nilai default ada di :root).
function setAttr(level: Density) {
  if (level === 'normal') delete document.documentElement.dataset.density;
  else document.documentElement.dataset.density = level;
}

/** Apply the saved density of this user to the page (call when the dashboard mounts). */
export function applyStoredDensity(userId: number) {
  setAttr(readStored(userId));
}

export function resetDensity() {
  setAttr('normal');
}

const STEP: Record<string, number> = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };

export default function DensityControl({ userId }: { userId: number }) {
  // Lazy init: this renders only after mount (dashboard layout gates on isMounted), so localStorage is available.
  const [level, setLevel] = useState<Density>(() => readStored(userId));
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  const choose = (next: Density) => {
    setLevel(next);
    setAttr(next);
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
    <div role="radiogroup" aria-label="Kerapatan" className="flex items-center justify-between gap-2">
      <span className="text-xs text-gray-500">Kerapatan</span>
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
