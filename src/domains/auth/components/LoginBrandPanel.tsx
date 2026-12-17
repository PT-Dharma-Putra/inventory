import { Package } from "lucide-react";

export function LoginBrandPanel() {
  return (
    <aside className="relative hidden lg:flex w-[45%] flex-col justify-between overflow-hidden bg-primary p-12 text-primary-foreground">
      {/* Grid + isometric box line art, CSS/SVG only */}
      <svg aria-hidden className="absolute inset-0 h-full w-full text-white/10" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="login-grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M32 0H0V32" fill="none" stroke="currentColor" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#login-grid)" />
      </svg>
      <div aria-hidden className="absolute -bottom-32 -right-24 h-[28rem] w-[28rem] rounded-full bg-white/10 blur-3xl" />
      <svg
        aria-hidden
        viewBox="0 0 240 240"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
        className="absolute -right-10 bottom-16 h-80 w-80 text-white/25"
      >
        {[
          [120, 20],
          [60, 55],
          [180, 55],
          [120, 90],
        ].map(([x, y]) => (
          <g key={`${x}-${y}`} transform={`translate(${x - 60} ${y})`}>
            <path d="M60 0 120 30 60 60 0 30Z" />
            <path d="M0 30V90L60 120V60M120 30V90L60 120" />
          </g>
        ))}
      </svg>

      <div className="relative flex items-center gap-2.5">
        <span className="flex size-9 items-center justify-center rounded-lg bg-white/15 ring-1 ring-white/25">
          <Package className="size-5" />
        </span>
        <span className="text-lg font-semibold tracking-tight">DPSA Sys</span>
      </div>

      <div className="relative max-w-md">
        <h2 className="text-3xl font-semibold leading-tight tracking-tight">Satu sistem untuk seluruh alur gudang.</h2>
        <p className="mt-4 text-base leading-relaxed text-primary-foreground/80">
          Sistem gudang terpadu untuk Gudang, PPIC, Purchasing, Keuangan, dan Produksi.
        </p>
      </div>

      <p className="relative text-sm text-primary-foreground/70">&copy; {new Date().getFullYear()} PT DPSA</p>
    </aside>
  );
}
