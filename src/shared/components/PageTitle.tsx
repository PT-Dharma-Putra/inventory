"use client";

import { createContext, useContext, useEffect, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { NoticeInfoButton } from '@/shared/components/Notice';

export type PageNotice = { dismissKey: string; title: string };
export type PageMeta = { title: string; description?: string; notice?: PageNotice; actions?: ReactNode };

// Layout dashboard menyediakan setter ini; tanpa layout (mis. di test) PageTitle menggambar header halamannya sendiri di halaman.
export const PageMetaSetterContext = createContext<Dispatch<SetStateAction<PageMeta | null>> | null>(null);

/** Header halaman (content-header): judul h1, deskripsi satu baris, tombol panduan, dan slot aksi di kanan. */
export function PageHeader({ title, description, notice, actions }: PageMeta) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-4 md:px-6 pt-4 pb-2">
      <div className="min-w-0 max-w-full">
        <h1 className="text-xl font-semibold text-gray-900 break-words">{title}</h1>
        {(description || notice) && (
          <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-gray-500">
            {description}
            {notice && <NoticeInfoButton dismissKey={notice.dismissKey} title={notice.title} />}
          </p>
        )}
      </div>
      {actions && <div className="flex max-w-full flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Judul halaman: didaftarkan ke layout dashboard, yang menggambarnya sebagai header di atas isi. */
export default function PageTitle({ title, description, notice, actions }: PageMeta) {
  const set = useContext(PageMetaSetterContext);
  const dk = notice?.dismissKey;
  const nt = notice?.title;
  // Daftarkan tiap render supaya `actions` (JSX baru) tetap segar; layout merender ulang headernya saja, bukan halaman.
  useEffect(() => {
    set?.({ title, description, notice: dk ? { dismissKey: dk, title: nt ?? title } : undefined, actions });
  });
  useEffect(() => () => set?.(null), [set]);
  if (set) return null;
  return <PageHeader title={title} description={description} notice={dk ? { dismissKey: dk, title: nt ?? title } : undefined} actions={actions} />;
}
