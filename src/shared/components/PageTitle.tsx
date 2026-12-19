"use client";

import { createContext, useContext, useEffect, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { NoticeInfoButton } from '@/shared/components/Notice';

export type PageNotice = { dismissKey: string; title: string };
/** Panah kembali di kiri judul: `href` untuk tautan, `onClick` untuk riwayat browser. */
export type PageBack = { href?: string; replace?: boolean; onClick?: () => void; label?: string };
export type PageMeta = { title: string; description?: string; notice?: PageNotice; actions?: ReactNode; back?: PageBack; badge?: ReactNode };

// Layout dashboard menyediakan setter ini; tanpa layout (mis. di test) PageTitle menggambar header halamannya sendiri di halaman.
export const PageMetaSetterContext = createContext<Dispatch<SetStateAction<PageMeta | null>> | null>(null);

const BACK = '-ml-1.5 inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900 pointer-coarse:size-11';

/** Header halaman (content-header): panah kembali, judul h1, badge status, deskripsi satu baris, tombol panduan, dan slot aksi di kanan. */
export function PageHeader({ title, description, notice, actions, back, badge }: PageMeta) {
  const label = back?.label ?? 'Kembali';
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-4 md:px-6 pt-4 pb-2">
      <div className="min-w-0 max-w-full">
        <div className="flex items-center gap-2">
          {back && (back.href
            ? <Link href={back.href} replace={back.replace} aria-label={label} title={label} className={BACK}><ArrowLeft className="size-5" /></Link>
            : <button type="button" onClick={back.onClick} aria-label={label} title={label} className={BACK}><ArrowLeft className="size-5" /></button>)}
          <h1 className="min-w-0 text-xl font-semibold text-gray-900 break-words">{title}</h1>
          {badge}
        </div>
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
export default function PageTitle({ title, description, notice, actions, back, badge }: PageMeta) {
  const set = useContext(PageMetaSetterContext);
  const dk = notice?.dismissKey;
  const nt = notice?.title;
  // Daftarkan tiap render supaya `actions` (JSX baru) tetap segar; layout merender ulang headernya saja, bukan halaman.
  useEffect(() => {
    set?.({ title, description, notice: dk ? { dismissKey: dk, title: nt ?? title } : undefined, actions, back, badge });
  });
  useEffect(() => () => set?.(null), [set]);
  if (set) return null;
  return <PageHeader title={title} description={description} notice={dk ? { dismissKey: dk, title: nt ?? title } : undefined} actions={actions} back={back} badge={badge} />;
}
