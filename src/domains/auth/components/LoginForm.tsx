"use client";

import { useState } from "react";
import { Eye, EyeOff, Loader2, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = {
  onSubmit: (email: string, password: string) => void;
  loading: boolean;
  error: string;
};

export function LoginForm({ onSubmit, loading, error }: Props) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);

  return (
    <main className="flex min-h-screen flex-1 flex-col px-6 py-6 sm:px-10">
      <div className="flex items-center gap-2.5">
        <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Package className="size-4" />
        </span>
        <span className="text-base font-semibold tracking-tight">DPSA Sys</span>
      </div>
      <div className="flex flex-1 items-center justify-center py-10">
      <div className="w-full max-w-[360px] animate-in fade-in duration-500 motion-reduce:animate-none">
        <h1 className="text-2xl font-semibold tracking-tight">Selamat datang kembali</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">Masuk dengan akun yang diberikan admin.</p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit(email, password);
          }}
          className="mt-8 space-y-5"
        >
          <div className="space-y-2">
            <Label htmlFor="login-email">Email</Label>
            <Input
              id="login-email"
              type="email"
              name="username"
              autoComplete="username"
              maxLength={191}
              required
              autoFocus
              className="h-10"
              placeholder="nama@perusahaan.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="login-password">Kata sandi</Label>
            <div className="relative">
              <Input
                id="login-password"
                type={show ? "text" : "password"}
                name="password"
                autoComplete="current-password"
                maxLength={100}
                required
                className="h-10 pr-10"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyUp={(e) => setCaps(e.getModifierState("CapsLock"))}
                onKeyDown={(e) => setCaps(e.getModifierState("CapsLock"))}
                onBlur={() => setCaps(false)}
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                aria-label={show ? "Sembunyikan password" : "Tampilkan password"}
                aria-pressed={show}
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
            {caps && <p className="text-xs text-amber-700">Caps Lock aktif.</p>}
          </div>

          {error && (
            <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          )}

          <Button type="submit" disabled={loading} className="h-10 w-full">
            {loading && <Loader2 className="size-4 animate-spin" />}
            {loading ? "Memproses..." : "Masuk"}
          </Button>
        </form>

        <p className="mt-8 text-sm text-muted-foreground">Lupa kata sandi? Hubungi Super Admin atau IT Support.</p>
      </div>
      </div>
      <p className="text-center text-xs text-muted-foreground">&copy; {new Date().getFullYear()} PT DPSA</p>
    </main>
  );
}
