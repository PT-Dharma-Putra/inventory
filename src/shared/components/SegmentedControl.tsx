"use client";

import { useRef, type KeyboardEvent, type ReactNode } from 'react';

const STEP: Record<string, number> = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };

type Option<T extends string> = { value: T; label: ReactNode; ariaLabel?: string };

// Pilih satu dari beberapa setelan: label di atas, segmen selebar wadah dan sama lebar supaya tidak terpotong.
export default function SegmentedControl<T extends string>({ label, options, value, onChange }: { label: string; options: Option<T>[]; value: T; onChange: (value: T) => void }) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  // Arrow keys move and select within the group (wrapping). Stop propagation so a surrounding DropdownMenu does not take them.
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const step = STEP[event.key];
    if (!step) return;
    event.preventDefault();
    event.stopPropagation();
    const next = (index + step + options.length) % options.length;
    onChange(options[next].value);
    buttons.current[next]?.focus();
  };

  return (
    <div>
      <span className="mb-1 block text-xs text-gray-500">{label}</span>
      <div role="radiogroup" aria-label={label} className="grid auto-cols-fr grid-flow-col rounded-lg bg-gray-100 p-0.5">
        {options.map((opt, index) => {
          const active = value === opt.value;
          return (
            <button
              key={opt.value}
              ref={(el) => {
                buttons.current[index] = el;
              }}
              type="button"
              role="radio"
              aria-label={opt.ariaLabel}
              aria-checked={active}
              tabIndex={active ? 0 : -1}
              onClick={() => onChange(opt.value)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={`h-8 min-w-0 truncate rounded-md px-2 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${active ? 'bg-white font-semibold text-primary shadow-sm' : 'text-gray-700 hover:bg-gray-200/60'}`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
