import { LoginProductPreview } from "./LoginProductPreview";

export function LoginBrandPanel() {
  return (
    <aside className="relative hidden w-[52%] flex-col justify-center overflow-hidden bg-slate-950 py-12 pl-12 text-white lg:flex">
      {/* Subtle wave + glow in the brand tone */}
      <div aria-hidden className="absolute -right-32 -top-32 size-[28rem] rounded-full bg-orange-700/25 blur-3xl" />
      <svg aria-hidden viewBox="0 0 800 300" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-1/2 w-full text-white/[0.04]">
        <path fill="currentColor" d="M0 120C150 40 300 200 450 120S700 40 800 100V300H0Z" />
      </svg>

      <div className="relative max-w-md">
        <h2 className="text-3xl font-semibold leading-tight tracking-tight">Kelola stok dan transaksi gudang dalam satu sistem</h2>
        <p className="mt-4 text-base leading-relaxed text-slate-300">
          Gudang, PPIC, Purchasing, Keuangan, dan Produksi terhubung dalam satu data yang sama.
        </p>
      </div>
      <div className="relative mt-12 -mr-24 h-[300px] overflow-hidden xl:h-[340px]">
        <LoginProductPreview />
      </div>
    </aside>
  );
}
