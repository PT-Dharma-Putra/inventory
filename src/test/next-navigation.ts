import { useSyncExternalStore } from 'react';
import { afterEach, vi } from 'vitest';

// Mock next/navigation dengan query string yang benar-benar berubah, supaya panel ?detail= membuka dan menutup.
// Pakai: vi.mock('next/navigation', async () => (await import('@/test/next-navigation')).navMock('/path'));
const state = { search: '', listeners: new Set<() => void>() };
const set = (url: string) => { state.search = url.split('?')[1] ?? ''; state.listeners.forEach((l) => l()); };

export const resetNav = () => set('/');

type Options = { push?: (url: string) => void; params?: Record<string, string> };

export const navMock = (pathname: string, { push, params = {} }: Options = {}) => {
  afterEach(resetNav);
  return {
    useRouter: () => ({ push: (url: string) => { push?.(url); set(url); }, replace: set, back: vi.fn() }),
    usePathname: () => pathname,
    useParams: () => params,
    redirect: (path: string) => { throw new Error(`redirect:${path}`); },
    useSearchParams: () => {
      const search = useSyncExternalStore((l) => { state.listeners.add(l); return () => state.listeners.delete(l); }, () => state.search);
      return new URLSearchParams(search);
    },
  };
};
