"use client";

import React, { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Package, LogOut, Menu, PanelLeft, X } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { refreshSession, logout } from '@/domains/auth/api';
import type { AuthUser } from '@/domains/auth/types';
import SidebarNav from '@/domains/auth/components/SidebarNav';
import AccessDenied from '@/domains/auth/components/AccessDenied';
import { canAccess } from '@/domains/auth/nav';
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

  const toggleSidebar = () => {
    const next = !sidebarOpen;
    setSidebarOpen(next);
    try {
      localStorage.setItem('sidebarOpen', String(next));
    } catch {
      // ignore: the choice just won't persist
    }
  };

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
    <div className="min-h-screen bg-gray-50 flex flex-col md:flex-row font-sans">
      {/* Sidebar for Desktop */}
      <aside className={`hidden ${sidebarOpen ? 'md:flex' : ''} flex-col w-64 shrink-0 bg-white shadow-xl border-r border-gray-100 z-10 md:sticky md:top-0 md:h-screen self-start`}>
        <div className="flex items-center justify-center h-20 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <Package className="w-8 h-8 text-blue-600" />
            <h1 className="text-xl font-bold bg-linear-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">DPSA Sys</h1>
          </div>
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
            <div className="flex items-center justify-between h-20 px-4 border-b border-gray-100">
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
      <main className="flex-1 flex flex-col min-w-0 bg-gray-50/50">
        {/* Header for Mobile/Desktop */}
        <header className="h-20 bg-white/80 backdrop-blur-md shadow-sm border-b border-gray-100 flex items-center justify-between px-6 z-20 sticky top-0">
          <div className="flex items-center md:hidden">
            <button
              onClick={() => setMobileNavOpen(true)}
              className="mr-3 p-2 -ml-2 text-gray-600 rounded-lg hover:bg-gray-100"
              aria-label="Buka menu"
            >
              <Menu className="w-6 h-6" />
            </button>
            <div className="flex items-center gap-2">
              <Package className="w-6 h-6 text-blue-600" />
              <span className="text-lg font-bold text-gray-800">DPSA Sys</span>
            </div>
          </div>
          
          <div className="hidden md:flex flex-1 items-center gap-3">
             <button
               onClick={toggleSidebar}
               className="p-2 text-gray-600 rounded-lg hover:bg-gray-100"
               aria-label={sidebarOpen ? "Tutup sidebar" : "Buka sidebar"}
               aria-expanded={sidebarOpen}
             >
               <PanelLeft className="w-5 h-5" />
             </button>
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
        <div className="flex-1 p-6 md:p-8 overflow-y-auto">
          <AuthUserProvider user={user}>
            {canAccess(user, pathname) ? children : <AccessDenied user={user} />}
          </AuthUserProvider>
        </div>
      </main>
    </div>
  );
}

