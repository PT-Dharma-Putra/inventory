"use client";

import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import LaporMasalahModal from "@/domains/auth/components/LaporMasalahModal";

// Next resets this boundary itself when the route changes, so navigating away recovers.
export default function DashboardError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  const [lapor, setLapor] = useState(false);
  return (
    <div className="flex flex-col items-center justify-center text-center py-24">
      <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mb-6">
        <TriangleAlert className="w-10 h-10 text-primary" />
      </div>
      <h1 className="text-2xl font-bold text-foreground mb-2">Halaman gagal dimuat</h1>
      <p className="text-muted-foreground max-w-md mb-6">Coba lagi. Jika berulang, laporkan ke IT.</p>
      <div className="flex gap-3">
        <Button onClick={() => unstable_retry()}>Coba lagi</Button>
        <Button variant="outline" onClick={() => setLapor(true)}>
          Laporkan masalah
        </Button>
      </div>
      {error.digest && <p className="mt-6 text-xs text-muted-foreground">Kode: {error.digest}</p>}
      {lapor && <LaporMasalahModal onClose={() => setLapor(false)} onSent={() => setLapor(false)} />}
    </div>
  );
}
