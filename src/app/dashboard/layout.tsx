"use client";

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Package, LogOut, Menu, PanelLeftClose, PanelLeftOpen, ChevronRight, X } from 'lucide-react';
import Link from 'next/link';
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { refreshSession, logout } from '@/domains/auth/api';
import type { AuthUser } from '@/domains/auth/types';
import SidebarNav from '@/domains/auth/components/SidebarNav';
import AccessDenied from '@/domains/auth/components/AccessDenied';
import { canAccess } from '@/domains/auth/nav';
import { breadcrumbFor } from '@/domains/auth/breadcrumb';
import { PageMetaSetterContext, PageInfoButton, type PageMeta } from '@/shared/components/PageTitle';
import { NoticeInfoButton } from '@/shared/components/Notice';
import { AuthUserProvider } from '@/domains/auth/user-context';
import NotificationBell from '@/domains/notification/components/NotificationBell';
import TextSizeControl, { applyStoredTextSize, resetTextSize } from '@/shared/components/TextSizeControl';
import DensityControl, { applyStoredDensity, resetDensity } from '@/shared/components/DensityControl';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isMounted, setIsMounted] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  // Judul dan deskripsi yang didaftarkan halaman lewat <PageTitle>; tanpa itu judul = nama menu di sidebar.
  const [meta, setMeta] = useState<PageMeta | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    try {
      return localStorage.getItem('sidebarOpen') !== 'false';
    } catch {
      return true; // no localStorage (SSR or blocked): default open
    }
  });

  useEffect(() => {
    refreshSession()
      .then(setUser)
      .catch(() => router.replace(`/?next=${encodeURIComponent(window.location.pathname)}`))
      .finally(() => setIsMounted(true));
  }, [router]);

  useEffect(() => {
    if (user) {
      applyStoredTextSize(user.id);
      applyStoredDensity(user.id);
    }
  }, [user]);

  // Warna aksi per divisi (lihat [data-divisi] di globals.css). Dipasang di <html> supaya dialog yang di-portal ke body ikut.
  const divisi = pathname?.split('/')[2] ?? '';
  useEffect(() => {
    document.documentElement.dataset.divisi = divisi;
  }, [divisi]);

  const toggleSidebar = useCallback(() => {
    setSidebarOpen((open) => {
      try {
        localStorage.setItem('sidebarOpen', String(!open));
      } catch {
        // ignore: the choice just won't persist
      }
      return !open;
    });
  }, []);

  // Ctrl+B / Cmd+B membuka-tutup sidebar, kecuali saat mengetik.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'b' || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
      if (e.target instanceof Element && e.target.closest('input, textarea, select, [role="combobox"], [contenteditable="true"]')) return;
      e.preventDefault();
      toggleSidebar();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [toggleSidebar]);

  const { trail, label } = breadcrumbFor(pathname ?? '');
  const title = meta?.title ?? label ?? '';
  useEffect(() => {
    if (title) document.title = `${title} · DPSA Sys`;
  }, [title]);

  const handleLogout = async () => {
    await logout();
    resetTextSize();
    resetDensity();
    router.push("/");
  };

  if (!isMounted || !user) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  const userName = user.fullName || user.username;
  const userJabatan = user.position || (user.isSuperadmin ? "Super Admin" : user.roleName || "Guest");

  return (
    <div className="min-h-screen bg-white flex flex-col md:flex-row font-sans">
      {/* Sidebar for Desktop */}
      <aside className={`hidden ${sidebarOpen ? 'md:flex' : ''} flex-col w-64 shrink-0 bg-white shadow-xl border-r border-gray-100 z-10 md:sticky md:top-0 md:h-screen self-start`}>
        <div className="flex items-center justify-between h-14 shrink-0 border-b border-gray-100 pl-5 pr-3">
          <div className="flex items-center gap-2">
            <Package className="w-6 h-6 text-blue-600" />
            <span className="text-lg font-bold bg-linear-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">DPSA Sys</span>
          </div>
          <button
            onClick={toggleSidebar}
            className="p-2 text-gray-500 rounded-lg hover:bg-gray-100"
            aria-label="Tutup sidebar"
            title="Tutup sidebar (Ctrl+B)"
          >
            <PanelLeftClose className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-6 px-4">
          <SidebarNav user={user} pathname={pathname} />
        </div>

      </aside>

      {/* Mobile navigation drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={() => setMobileNavOpen(false)}></div>
          <aside className="relative flex flex-col w-72 max-w-[85%] h-full bg-white shadow-xl">
            <div className="flex items-center justify-between h-14 px-4 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <Package className="w-6 h-6 text-blue-600" />
                <span className="text-lg font-bold text-gray-800">DPSA Sys</span>
              </div>
              <button onClick={() => setMobileNavOpen(false)} className="p-2 text-gray-500 rounded-lg hover:bg-gray-100" aria-label="Tutup menu">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto py-6 px-4">
              <SidebarNav user={user} pathname={pathname} onNavigate={() => setMobileNavOpen(false)} />
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 bg-white">
        {/* Header for Mobile/Desktop */}
        <header className="h-14 bg-white/90 backdrop-blur-md border-b border-gray-100 flex items-center justify-between gap-4 px-4 md:px-6 z-20 sticky top-0">
          <div className="flex min-w-0 items-center gap-2">
            <button
              onClick={() => setMobileNavOpen(true)}
              className="p-2 -ml-2 text-gray-600 rounded-lg hover:bg-gray-100 md:hidden"
              aria-label="Buka menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            {!sidebarOpen && (
              <button
                onClick={toggleSidebar}
                className="hidden md:inline-flex p-2 -ml-2 text-gray-500 rounded-lg hover:bg-gray-100"
                aria-label="Buka sidebar"
                title="Buka sidebar (Ctrl+B)"
              >
                <PanelLeftOpen className="w-5 h-5" />
              </button>
            )}
            <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1.5 text-sm text-gray-500 min-w-0">
              {trail.map((c, i) => (
                <React.Fragment key={`${c.label}-${i}`}>
                  {c.href ? <Link href={c.href} className="truncate hover:text-gray-900">{c.label}</Link> : <span className="truncate">{c.label}</span>}
                  <ChevronRight className="w-3.5 h-3.5 shrink-0 text-gray-300" aria-hidden="true" />
                </React.Fragment>
              ))}
            </nav>
            {title && <h1 className="truncate text-base font-semibold text-gray-900">{title}</h1>}
            {meta?.description && <PageInfoButton description={meta.description} />}
            {meta?.notice && <NoticeInfoButton dismissKey={meta.notice.dismissKey} title={meta.notice.title} />}
          </div>

          <div className="flex items-center gap-4">
             <NotificationBell />
             <DropdownMenu>
               <DropdownMenuTrigger className="flex items-center gap-3 rounded-lg p-1 hover:bg-gray-100" aria-label="Menu profil">
                 <div className="flex-col items-end hidden md:flex">
                   <span className="text-sm font-semibold text-gray-800">{userName || "User"}</span>
                   <span className="text-xs text-gray-500">{userJabatan}</span>
                 </div>
                 <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold shadow-inner">
                   {userName?.charAt(0) || "U"}
                 </div>
               </DropdownMenuTrigger>
               <DropdownMenuContent align="end" className="w-64">
                 <DropdownMenuGroup>
                   <DropdownMenuLabel>Tampilan</DropdownMenuLabel>
                   <div className="px-1.5 pb-1.5"><TextSizeControl userId={user.id} /></div>
                   <div className="px-1.5 pb-1.5"><DensityControl userId={user.id} /></div>
                 </DropdownMenuGroup>
                 <DropdownMenuSeparator />
                 <DropdownMenuItem variant="destructive" onClick={handleLogout}>
                   <LogOut /> Keluar
                 </DropdownMenuItem>
               </DropdownMenuContent>
             </DropdownMenu>
          </div>
        </header>

        {/* Page Content */}
        <div className="flex-1 p-4 md:p-6 overflow-y-auto">
          <AuthUserProvider user={user}>
            <PageMetaSetterContext.Provider value={setMeta}>
              {canAccess(user, pathname) ? children : <AccessDenied user={user} />}
            </PageMetaSetterContext.Provider>
          </AuthUserProvider>
        </div>
      </main>
    </div>
  );
}

