import { useEffect, useState, type ReactNode } from 'react';
import { CircleAlert, Info, TriangleAlert, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type Tone = 'info' | 'warning' | 'error';

const TONES = {
  info: { box: 'bg-blue-50 border-blue-200 text-blue-800', title: 'text-blue-900', Icon: Info },
  warning: { box: 'bg-amber-50 border-amber-200 text-amber-800', title: 'text-amber-900', Icon: TriangleAlert },
  error: { box: 'bg-red-50 border-red-200 text-red-800', title: 'text-red-900', Icon: CircleAlert },
} as const;

const storageKey = (key: string) => `notice:${key}`;

function readDismissed(key?: string) {
  if (!key) return false;
  try { return localStorage.getItem(storageKey(key)) === '1'; } catch { return false; }
}

const REOPEN_EVENT = 'notice:reopen';
const DISMISS_EVENT = 'notice:dismissed';

type Props = { tone: Tone; title: string; children?: ReactNode; dismissKey?: string; className?: string };

export default function Notice({ tone, title, children, dismissKey, className }: Props) {
  const [hidden, setHidden] = useState(() => readDismissed(dismissKey));
  const [prevKey, setPrevKey] = useState(dismissKey);
  if (prevKey !== dismissKey) { setPrevKey(dismissKey); setHidden(readDismissed(dismissKey)); }

  // Re-show when NoticeInfoButton clears the key.
  useReopen(dismissKey, () => setHidden(false));

  if (hidden) return null;
  const { box, title: titleCls, Icon } = TONES[tone];
  const dismissible = !!dismissKey && tone !== 'error';

  const dismiss = () => {
    try { localStorage.setItem(storageKey(dismissKey!), '1'); } catch { /* storage unavailable */ }
    setHidden(true);
    window.dispatchEvent(new CustomEvent(DISMISS_EVENT, { detail: dismissKey }));
  };

  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={cn('flex gap-3 rounded-lg border px-3.5 py-3 text-sm', box, className)}>
      <Icon aria-hidden="true" className="size-5 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className={cn('font-semibold', titleCls)}>{title}</p>
        {children && <div className="leading-5">{children}</div>}
      </div>
      {dismissible && (
        <Button type="button" variant="ghost" size="icon-xs" aria-label="Tutup pemberitahuan" onClick={dismiss} className="-mr-1 -mt-0.5 shrink-0">
          <X />
        </Button>
      )}
    </div>
  );
}

function useReopen(key: string | undefined, onReopen: () => void) {
  useEffect(() => {
    if (!key) return;
    const handler = (e: Event) => { if ((e as CustomEvent<string>).detail === key) onReopen(); };
    window.addEventListener(REOPEN_EVENT, handler);
    return () => window.removeEventListener(REOPEN_EVENT, handler);
  });
}

/** Text button beside a page description; shows a previously dismissed notice again. Hidden while the notice is visible. */
export function NoticeInfoButton({ dismissKey, title }: { dismissKey: string; title: string }) {
  const [dismissed, setDismissed] = useState(() => readDismissed(dismissKey));
  useEffect(() => {
    const on = (e: Event) => { if ((e as CustomEvent<string>).detail === dismissKey) setDismissed(true); };
    window.addEventListener(DISMISS_EVENT, on);
    return () => window.removeEventListener(DISMISS_EVENT, on);
  }, [dismissKey]);
  if (!dismissed) return null;
  const reopen = () => {
    try { localStorage.removeItem(storageKey(dismissKey)); } catch { /* storage unavailable */ }
    setDismissed(false);
    window.dispatchEvent(new CustomEvent(REOPEN_EVENT, { detail: dismissKey }));
  };
  return (
    <button
      type="button"
      onClick={reopen}
      aria-label={`Tampilkan pemberitahuan: ${title}`}
      title={title}
      className="shrink-0 rounded text-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
    >
      Tampilkan panduan
    </button>
  );
}
