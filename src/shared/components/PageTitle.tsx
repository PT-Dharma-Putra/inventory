"use client";

import { createContext, useContext, useEffect, type Dispatch, type SetStateAction } from 'react';
import { Info } from 'lucide-react';
import { NoticeInfoButton } from '@/shared/components/Notice';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

export type PageNotice = { dismissKey: string; title: string };
export type PageMeta = { title: string; description?: string; notice?: PageNotice };

// Layout dashboard menyediakan setter ini; tanpa layout (mis. di test) PageTitle menggambar judul dan deskripsinya sendiri di halaman.
export const PageMetaSetterContext = createContext<Dispatch<SetStateAction<PageMeta | null>> | null>(null);

/** Tombol ⓘ di samping judul: popover berisi deskripsi halaman. */
export function PageInfoButton({ description }: { description: string }) {
  return (
    <Popover>
      <PopoverTrigger
        aria-label="Tentang halaman ini"
        className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <Info className="size-4" aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 text-sm text-gray-600">{description}</PopoverContent>
    </Popover>
  );
}

/** Judul halaman: tampil sebagai h1 di header dashboard (setelah breadcrumb), deskripsinya di tombol ⓘ. */
export default function PageTitle({ title, description, notice }: PageMeta) {
  const set = useContext(PageMetaSetterContext);
  const dk = notice?.dismissKey;
  const nt = notice?.title;
  useEffect(() => {
    if (!set) return;
    set({ title, description, notice: dk ? { dismissKey: dk, title: nt ?? title } : undefined });
    return () => set(null);
  }, [set, title, description, dk, nt]);
  if (set) return null;
  return (
    <div className="mb-4">
      <div className="flex items-center gap-2">
        <h1 className="text-base font-semibold text-gray-900">{title}</h1>
        {dk && <NoticeInfoButton dismissKey={dk} title={nt ?? title} />}
      </div>
      {description && <p className="text-sm text-gray-500">{description}</p>}
    </div>
  );
}
