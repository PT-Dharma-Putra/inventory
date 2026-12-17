"use client";

import React from "react";
import PageTitle from '@/shared/components/PageTitle';

// Placeholder for purchasing menu pages that are not built yet, so the sidebar link has a target.
export default function BelumTersedia({ title }: { title: string }) {
  return (
    <div className="space-y-6">
      <div>
        <PageTitle title={title} description="Halaman ini belum tersedia." />
      </div>
    </div>
  );
}
