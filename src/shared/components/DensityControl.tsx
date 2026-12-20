"use client";

import { useState } from 'react';
import SegmentedControl from './SegmentedControl';

export const DENSITY_LEVELS = ['padat', 'normal', 'lega'] as const;

export type Density = (typeof DENSITY_LEVELS)[number];

const storageKey = (userId: number) => `density:${userId}`;

const OPTIONS: { value: Density; label: string }[] = [
  { value: 'padat', label: 'Padat' },
  { value: 'normal', label: 'Normal' },
  { value: 'lega', label: 'Lega' },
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

export default function DensityControl({ userId }: { userId: number }) {
  // Lazy init: this renders only after mount (dashboard layout gates on isMounted), so localStorage is available.
  const [level, setLevel] = useState<Density>(() => readStored(userId));

  const choose = (next: Density) => {
    setLevel(next);
    setAttr(next);
    try {
      localStorage.setItem(storageKey(userId), next);
    } catch {
      // ignore: the choice just won't persist
    }
  };

  return <SegmentedControl label="Kerapatan" options={OPTIONS} value={level} onChange={choose} />;
}
