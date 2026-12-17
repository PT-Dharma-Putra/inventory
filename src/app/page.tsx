"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { login, dashboardPathFor, refreshSession, safeNextPath } from "@/domains/auth/api";
import { LoginBrandPanel } from "@/domains/auth/components/LoginBrandPanel";
import { LoginForm } from "@/domains/auth/components/LoginForm";
import { ApiError } from "@/shared/lib/api-client";

// Page the user was sent away from (set by the dashboard layout), if it is a safe dashboard path.
const nextPath = () => safeNextPath(new URLSearchParams(window.location.search).get("next"));

export default function LoginPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    refreshSession()
      .then((user) => {
        // Sesi dari tab/kunjungan sebelumnya masih valid, jangan tampilkan form
        // login lagi. Login ulang di sini akan merotasi refresh token backend
        // dan mencabut sesi yang sedang aktif itu.
        router.replace(nextPath() ?? dashboardPathFor(user));
      })
      .catch(() => setCheckingSession(false));
  }, [router]);

  const handleLogin = async (email: string, password: string) => {
    setLoading(true);
    setError("");

    try {
      const user = await login(email, password);
      router.push(nextPath() ?? dashboardPathFor(user));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Tidak bisa menghubungi server.");
      setLoading(false);
    }
  };

  if (checkingSession) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="size-6 animate-spin text-muted-foreground" aria-label="Memeriksa sesi" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-background">
      <LoginBrandPanel />
      <LoginForm onSubmit={handleLogin} loading={loading} error={error} />
    </div>
  );
}
