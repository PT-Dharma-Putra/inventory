"use client";

import React from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { dashboardPathFor } from "../api";
import type { AuthUser } from "../types";

export default function AccessDenied({ user }: { user: AuthUser }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-24 animate-in fade-in duration-500">
      <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mb-6">
        <ShieldAlert className="w-10 h-10 text-primary" />
      </div>
      <p className="text-sm font-semibold text-primary tracking-widest mb-2">403</p>
      <h1 className="text-2xl font-bold text-foreground mb-2">Akses ditolak</h1>
      <p className="text-muted-foreground max-w-md mb-8">
        Peran {user.roleName} tidak punya izin membuka halaman ini. Hubungi administrator.
      </p>
      <Link href={dashboardPathFor(user)} className={buttonVariants()}>
        Kembali ke beranda
      </Link>
    </div>
  );
}
