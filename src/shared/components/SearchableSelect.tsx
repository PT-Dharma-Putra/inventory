"use client";

import React, { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

// description: optional second line under the label in the list (not on the closed control); also searched.
export type SelectOption = { value: string; label: string; group?: string; description?: string };

type Props = {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  groups?: { label: string; emptyText?: string }[];
  placeholder: string;
  'aria-label': string;
  className?: string;
  emptyText?: string;
  disabled?: boolean;
  // Server-side search: called with the typed text; the list is then not filtered here.
  onSearch?: (q: string) => void;
  // True while the search result is stale (typing/debounce/request): Enter does nothing and the list shows a loading text.
  pending?: boolean;
  // Focus the input as soon as this select mounts (a row just added by the user): the list opens and typing filters it.
  autoFocus?: boolean;
  // Typing hint shown in the empty input while focused. Default: "Ketik <aria-label> untuk mencari…".
  searchHint?: string;
  // Called after a pick by Enter or mouse click (not by Tab), once the value is set.
  onPicked?: () => void;
};

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const SINGKATAN = new Set(['SPK', 'PIC', 'ID']);

// "Nama Item" -> "nama item", "SPK" -> "SPK", "Satuan baris 3" -> "satuan".
function namaField(label: string) {
  return label
    .replace(/\s+baris\s+\d+$/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((kata) => (SINGKATAN.has(kata.toUpperCase()) ? kata.toUpperCase() : kata.toLowerCase()))
    .join(' ');
}

// Searchable dropdown: the input itself is the search box, the list sits below it.
// The list is position: fixed so the scrolling table it sits in cannot clip it.
export default function SearchableSelect({ value, onChange, options, groups, placeholder, 'aria-label': ariaLabel, className = '', emptyText = 'Tidak ada data', disabled = false, onSearch, pending = false, autoFocus = false, searchHint, onPicked }: Props) {
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  // Text typed while open; `typing` is false right after opening so the full list shows.
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState<{ top?: number; bottom?: number; left: number; width: number }>({ top: 0, left: 0, width: 0 });
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // The focusing mouse click must not move the caret, or the select() on focus is lost.
  const fokusBaru = useRef(false);
  const listId = useId();

  const selected = options.find((o) => o.value === value);
  const shown = open ? text : (selected?.label ?? '');
  const hint = searchHint ?? (namaField(ariaLabel) ? `Ketik ${namaField(ariaLabel)} untuk mencari…` : 'Ketik untuk mencari…');
  // Every whitespace-separated token must occur in label + description, in any order.
  const tokens = typing ? text.trim().toLowerCase().split(/\s+/).filter(Boolean) : [];
  const ordered = groups ? [
    ...groups.flatMap((group) => options.filter((o) => o.group === group.label)),
    ...options.filter((o) => !groups.some((group) => o.group === group.label)),
  ] : options;
  // With onSearch the server already filtered the options: only highlight, never filter here.
  const filtered = tokens.length && !onSearch ? ordered.filter((o) => { const hay = `${o.label} ${o.description ?? ''}`.toLowerCase(); return tokens.every((t) => hay.includes(t)); }) : ordered;
  const indices = new Map(filtered.map((o, i) => [o.value, i]));
  const optionId = (i: number) => `${listId}-opt-${i}`;

  const posisi = () => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.max(rect.width, 220);
    // Not enough room below for the list (~300px): open it upwards when there is more room above.
    const flip = window.innerHeight - rect.bottom < 300 && rect.top > window.innerHeight - rect.bottom;
    setPos(flip ? { bottom: window.innerHeight - rect.top + 2, left: rect.left, width } : { top: rect.bottom + 2, left: rect.left, width });
  };

  const buka = () => {
    posisi();
    setText(selected?.label ?? '');
    setTyping(false);
    onSearch?.('');
    setActive(Math.max(0, ordered.findIndex((o) => o.value === value)));
    setOpen(true);
  };

  const pilih = (option: SelectOption) => {
    onChange(option.value);
    setOpen(false);
  };

  // Wraps every token occurrence in bold; no yellow highlight.
  const sorot = (teks: string) => {
    if (!tokens.length) return teks;
    const bagian = teks.split(new RegExp(`(${tokens.map(escapeRegex).join('|')})`, 'gi'));
    return bagian.map((b, i) => (i % 2 ? <mark key={i} className="bg-transparent font-semibold text-inherit">{b}</mark> : b));
  };

  const onInputChange = (v: string) => {
    if (!open) posisi();
    setOpen(true);
    setText(v);
    setTyping(true);
    setActive(0);
    onSearch?.(v);
  };

  const diamSaatFokus = useRef(false);
  useEffect(() => {
    if (!autoFocus) return;
    // Fokus otomatis saat modal dibuka: kursor siap, daftar baru terbuka saat mengetik, klik, atau panah bawah.
    diamSaatFokus.current = true;
    inputRef.current?.focus();
    diamSaatFokus.current = false;
    wrapRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [autoFocus]);

  // Keep the highlighted option visible while arrowing through the list.
  useEffect(() => {
    if (open) document.getElementById(`${listId}-opt-${active}`)?.scrollIntoView?.({ block: 'nearest' });
  }, [active, open, listId]);

  // Close when the page or table scrolls (the fixed list would drift away) or the window resizes.
  useEffect(() => {
    if (!open) return;
    const scroll = (e: Event) => {
      if (!panelRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const resize = () => setOpen(false);
    document.addEventListener('scroll', scroll, true);
    window.addEventListener('resize', resize);
    return () => {
      document.removeEventListener('scroll', scroll, true);
      window.removeEventListener('resize', resize);
    };
  }, [open]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) return buka();
      setActive((i) => (e.key === 'ArrowDown' ? Math.min(i + 1, filtered.length - 1) : Math.max(i - 1, 0)));
    } else if (e.key === 'Enter') {
      // Never submit the surrounding form: Enter on a closed list only opens it.
      e.preventDefault();
      if (!open) return buka();
      if (!pending && filtered[active]) {
        pilih(filtered[active]);
        onPicked?.();
      }
    } else if (e.key === 'Escape') {
      if (!open) return;
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    } else if (e.key === 'Tab') {
      // Exactly one match while typing: take it. Otherwise leave the value alone; focus moves on naturally.
      if (open && typing && !pending && filtered.length === 1) pilih(filtered[0]);
      else setOpen(false);
    }
  };

  const renderOption = (o: SelectOption) => {
    const i = indices.get(o.value) ?? 0;
    return (
      <li
        key={o.value}
        id={optionId(i)}
        role="option"
        aria-selected={o.value === value}
        onMouseEnter={() => setActive(i)}
        onClick={() => { pilih(o); onPicked?.(); }}
        className={`px-3 py-2 pointer-coarse:py-3 text-sm cursor-pointer ${i === active ? 'bg-gray-200' : ''} ${o.value === value ? 'font-semibold text-gray-900' : 'text-gray-800'}`}
      >
        <span className="block">{sorot(o.label)}</span>
        {o.description && <span className="block text-xs text-gray-500">{sorot(o.description)}</span>}
      </li>
    );
  };

  return (
    <>
      <div ref={wrapRef} className="relative">
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          disabled={disabled}
          value={shown}
          placeholder={focused && !shown ? hint : placeholder}
          onChange={(e) => onInputChange(e.target.value)}
          onFocus={(e) => {
            setFocused(true);
            fokusBaru.current = true;
            if (!diamSaatFokus.current) buka();
            e.currentTarget.select();
          }}
          onBlur={() => {
            setFocused(false);
            fokusBaru.current = false;
            setOpen(false);
          }}
          onMouseUp={(e) => {
            if (!fokusBaru.current) return;
            fokusBaru.current = false;
            e.preventDefault();
          }}
          onClick={(e) => {
            if (!open && !disabled) {
              buka();
              e.currentTarget.select();
            }
          }}
          onKeyDown={onKeyDown}
          aria-label={ariaLabel}
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={open && filtered[active] ? optionId(active) : undefined}
          aria-autocomplete="list"
          className={`w-full truncate pr-8 text-left cursor-pointer disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-400 ${className}`}
        />
        <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-800" strokeWidth={2.5} />
      </div>

      {open && !disabled && (
        <div
          ref={panelRef}
          // Keep focus in the input when the list or its scrollbar is pressed.
          onMouseDown={(e) => e.preventDefault()}
          style={{ top: pos.top, bottom: pos.bottom, left: pos.left, width: pos.width }}
          className="fixed z-[60] bg-white border border-gray-300 rounded-lg shadow-lg overflow-hidden"
        >
          <ul id={listId} role="listbox" aria-label={`Pilihan ${ariaLabel}`} className="max-h-56 overflow-y-auto py-1">
            {(pending || filtered.length === 0) && <li className="px-3 py-2 text-sm text-gray-400 italic">{pending ? 'Memuat...' : emptyText}</li>}
            {!pending && (groups ? <>
              {groups.map((group, i) => {
                const members = filtered.filter((o) => o.group === group.label);
                return <li key={group.label} role="presentation" className={i > 0 ? 'mt-1 border-t border-gray-200 pt-1' : ''}>
                  <ul role="group" aria-label={group.label}>
                    <li role="presentation" className="px-3 py-2 text-xs font-semibold text-gray-500">{group.label}</li>
                    {members.map(renderOption)}
                    {!members.length && !tokens.length && group.emptyText && <li role="presentation" className="px-3 pb-2 text-xs text-gray-400 italic">{group.emptyText}</li>}
                  </ul>
                </li>;
              })}
              {filtered.filter((o) => !groups.some((group) => o.group === group.label)).map(renderOption)}
            </> : filtered.map(renderOption))}
          </ul>
        </div>
      )}
    </>
  );
}
