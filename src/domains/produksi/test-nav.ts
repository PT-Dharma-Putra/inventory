import { useSyncExternalStore } from 'react';

// Mock next/navigation dengan query string yang benar-benar berubah, supaya panel ?detail= membuka dan menutup.
const state = { search: '', listeners: new Set<() => void>() };
const set = (url: string) => { state.search = url.split('?')[1] ?? ''; state.listeners.forEach((l) => l()); };

export const resetNav = () => set('/');

export const navMock = (pathname: string) => ({
  useRouter: () => ({ push: set, replace: set, back: () => {} }),
  usePathname: () => pathname,
  useParams: () => ({}),
  redirect: (path: string) => { throw new Error(`redirect:${path}`); },
  useSearchParams: () => {
    const search = useSyncExternalStore((l) => { state.listeners.add(l); return () => state.listeners.delete(l); }, () => state.search);
    return new URLSearchParams(search);
  },
});
