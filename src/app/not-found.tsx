import Link from "next/link";
import { SearchX } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center text-center p-6">
      <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mb-6">
        <SearchX className="w-10 h-10 text-primary" />
      </div>
      <p className="text-sm font-semibold text-primary tracking-widest mb-2">404</p>
      <h1 className="text-2xl font-bold text-foreground mb-2">Halaman tidak ditemukan</h1>
      <p className="text-muted-foreground max-w-md mb-8">Alamat salah atau halaman sudah dipindah.</p>
      <Link href="/dashboard" className={buttonVariants()}>
        Kembali ke beranda
      </Link>
    </div>
  );
}
