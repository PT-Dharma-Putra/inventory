"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Package, Clock, type LucideIcon } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { visibleNav } from "@/domains/auth/nav";
import { itemTargetPath } from "@/domains/auth/item-target";
import type { AuthUser } from "@/domains/auth/types";
import { listItems } from "@/domains/inventory/api";

type Entry = { key: string; label: string; hint: string; href: string; icon: LucideIcon };

const recentKey = (u: AuthUser) => `cmdRecent:${u.id}`;
const readRecent = (u: AuthUser): Entry[] => {
  try {
    return (JSON.parse(localStorage.getItem(recentKey(u)) ?? "[]") as Omit<Entry, "icon">[]).map((r) => ({ ...r, icon: Clock }));
  } catch {
    return [];
  }
};

export function CommandPaletteButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-2 h-8 pointer-coarse:h-11 px-2.5 rounded-lg border border-gray-200 text-sm text-gray-500 hover:bg-gray-50"
      aria-label="Cari (Ctrl K)"
    >
      <Search className="w-4 h-4" />
      <span className="hidden sm:inline">Cari…</span>
      <kbd className="hidden md:inline rounded bg-gray-100 px-1.5 text-xs text-gray-500">Ctrl K</kbd>
    </button>
  );
}

export default function CommandPalette({ user, open, onOpenChange: setOpen }: { user: AuthUser; open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [items, setItems] = useState<Entry[]>([]);
  const onOpenChange = useCallback((o: boolean) => {
    if (!o) {
      setQuery("");
      setItems([]);
      setActive(0);
    }
    setOpen(o);
  }, [setOpen]);
  const canItems = user.isSuperadmin || user.permissions.includes("item.view");

  // Ctrl+K / Cmd+K dari mana saja, termasuk saat mengetik.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "k" || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
      e.preventDefault();
      onOpenChange(!open);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  const pages = useMemo<Entry[]>(
    () => visibleNav(user).flatMap((d) => d.groups.flatMap((g) => g.items.map((i) => ({ key: i.href, label: i.label, hint: `${d.label} · ${g.title}`, href: i.href, icon: d.icon })))),
    [user],
  );

  const q = query.trim().toLowerCase();
  const matchedPages = useMemo(() => {
    if (!q) return [];
    const words = q.split(/\s+/);
    return pages.filter((p) => words.every((w) => `${p.label} ${p.hint}`.toLowerCase().includes(w))).slice(0, 8);
  }, [pages, q]);
  const recent = useMemo(() => (open && !q ? readRecent(user) : []), [open, q, user]);

  // Pencarian barang: tunda 250ms, 8 teratas.
  useEffect(() => {
    if (!canItems || q.length < 2) return;
    let stale = false;
    const t = setTimeout(() => {
      listItems({ search: q, pageSize: 8 })
        .then((r) => {
          if (stale) return;
          const base = itemTargetPath(user);
          setItems(r.rows.map((i) => ({ key: `item-${i.id}`, label: i.name, hint: i.code ?? "-", href: `${base}?detail=${i.id}`, icon: Package })));
        })
        .catch(() => !stale && setItems([]));
    }, 250);
    return () => {
      stale = true;
      clearTimeout(t);
    };
  }, [q, canItems, user]);

  const sections = [
    { title: "Terakhir dibuka", list: recent },
    { title: "Halaman", list: matchedPages },
    { title: "Barang", list: canItems && q.length >= 2 ? items : [] },
  ].filter((s) => s.list.length > 0);
  const flat = sections.flatMap((s) => s.list);
  const cur = Math.min(active, flat.length - 1);

  const go = (e: Entry) => {
    try {
      const next = [e, ...readRecent(user).filter((r) => r.key !== e.key)].slice(0, 5).map(({ key, label, hint, href }) => ({ key, label, hint, href }));
      localStorage.setItem(recentKey(user), JSON.stringify(next));
    } catch {
      // riwayat tidak tersimpan, tidak masalah
    }
    onOpenChange(false);
    router.push(e.href);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (flat.length) setActive((a) => (a + (e.key === "ArrowDown" ? 1 : -1) + flat.length) % flat.length);
    } else if (e.key === "Enter" && flat[cur]) {
      e.preventDefault();
      go(flat[cur]);
    }
  };

  let idx = -1;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl sm:max-w-xl p-0 gap-0 top-[20%] translate-y-0" showCloseButton={false} onKeyDown={onKeyDown}>
        <DialogTitle className="sr-only">Pencarian cepat</DialogTitle>
        <div className="flex items-center gap-2 border-b border-gray-100 px-3">
          <Search className="w-4 h-4 text-gray-400" />
          <Input autoFocus value={query} onChange={(e) => { setQuery(e.target.value); setActive(0); }} placeholder="Cari halaman atau barang…" className="border-0 shadow-none focus-visible:ring-0 h-11" />
        </div>
        <div className="max-h-80 overflow-y-auto p-2" role="listbox">
          {flat.length === 0 && <p className="px-3 py-6 text-center text-sm text-gray-500">{q ? "Tidak ada hasil." : "Ketik untuk mencari halaman atau barang."}</p>}
          {sections.map((s) => (
            <div key={s.title}>
              <p className="px-3 pt-2 pb-1 text-xs font-medium text-gray-500">{s.title}</p>
              {s.list.map((e) => {
                const i = ++idx;
                const Icon = e.icon;
                return (
                  <button
                    key={e.key}
                    role="option"
                    aria-selected={i === cur}
                    onMouseMove={() => setActive(i)}
                    onClick={() => go(e)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm ${i === cur ? "bg-gray-100" : ""}`}
                  >
                    <Icon className="w-4 h-4 shrink-0 text-gray-500" />
                    <span className="truncate text-gray-900">{e.label}</span>
                    <span className="ml-auto truncate text-xs text-gray-500">{e.hint}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
