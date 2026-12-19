"use client";

import { Button } from "@/components/ui/button";
import "./globals.css";

// Replaces the root layout, so it brings its own <html>/<body> and uses no providers.
export default function GlobalError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  return (
    <html lang="id">
      <body className="min-h-screen flex flex-col items-center justify-center text-center p-6">
        <h1 className="text-2xl font-bold mb-2">Halaman gagal dimuat</h1>
        <p className="text-muted-foreground max-w-md mb-6">Coba lagi. Jika berulang, laporkan ke IT.</p>
        <Button onClick={() => unstable_retry()}>Coba lagi</Button>
        {error.digest && <p className="mt-6 text-xs text-muted-foreground">Kode: {error.digest}</p>}
      </body>
    </html>
  );
}
