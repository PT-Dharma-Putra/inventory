import { AlertTriangle, Bell, ChevronDown, FolderKanban, LayoutDashboard, Package, Search } from "lucide-react";

const ROWS = [
  ["BRG-0001", "Besi siku 40x40", "Rak A-01", "248 btg", false],
  ["BRG-0014", "Plat MS 3mm", "Rak B-03", "86 lbr", false],
  ["BRG-0027", "Baut M10", "Rak C-02", "12 pcs", true],
  ["BRG-0033", "Pipa galvanis 2\"", "Rak A-04", "130 btg", false],
  ["BRG-0041", "Cat dasar abu", "Rak D-01", "54 klg", false],
] as const;

const MENU = ["Dashboard", "Data barang", "Barang masuk", "Barang keluar", "Stok opname", "Laporan"];

/** Static, decorative mock of the app. No real data. */
export function LoginProductPreview() {
  return (
    <div aria-hidden className="pointer-events-none relative select-none motion-safe:animate-in motion-safe:fade-in duration-700">
      <div className="h-[330px] w-[760px] origin-top-left scale-[0.78] overflow-hidden rounded-xl bg-white text-slate-800 shadow-2xl shadow-black/40 ring-1 ring-white/10 xl:scale-[0.9]">
        <div className="flex h-full">
          <div className="w-44 shrink-0 border-r border-slate-200 bg-slate-50 p-3">
            <div className="mb-3 flex items-center gap-2 text-[11px] font-semibold">
              <span className="flex size-5 items-center justify-center rounded bg-orange-700 text-white"><Package className="size-3" /></span>
              DPSA Sys
            </div>
            <div className="mb-3 flex items-center justify-between rounded-md border border-slate-200 bg-white px-2 py-1.5 text-[10px] font-medium">
              Gudang <ChevronDown className="size-3 text-slate-400" />
            </div>
            {MENU.map((m, i) => (
              <div key={m} className={`mb-0.5 flex items-center gap-2 rounded-md px-2 py-1.5 text-[10px] ${i === 1 ? "bg-orange-50 font-semibold text-orange-800" : "text-slate-600"}`}>
                {i === 0 ? <LayoutDashboard className="size-3" /> : <FolderKanban className="size-3" />}
                {m}
              </div>
            ))}
          </div>
          <div className="flex-1 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 text-[10px] text-slate-500">
              <span>Gudang / <span className="font-semibold text-slate-800">Data barang</span></span>
              <span className="flex items-center gap-3"><Search className="size-3" /><Bell className="size-3" /></span>
            </div>
            <div className="p-4">
              <p className="mb-2 text-xs font-semibold">Data barang</p>
              <div className="overflow-hidden rounded-lg border border-slate-200">
                <div className="grid grid-cols-[1fr_1.6fr_1fr_1fr] bg-slate-50 px-3 py-1.5 text-[9px] font-semibold uppercase tracking-wide text-slate-500">
                  <span>Kode</span><span>Nama</span><span>Lokasi</span><span className="text-right">Stok</span>
                </div>
                {ROWS.map(([kode, nama, lok, stok, low]) => (
                  <div key={kode} className="grid grid-cols-[1fr_1.6fr_1fr_1fr] items-center border-t border-slate-100 px-3 py-1.5 text-[10px]">
                    <span className="font-mono text-slate-500">{kode}</span>
                    <span className="font-medium">{nama}</span>
                    <span><span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] text-slate-600">{lok}</span></span>
                    <span className={`text-right font-semibold ${low ? "text-red-600" : ""}`}>{stok}</span>
                  </div>
                ))}
                <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-3 py-1.5 text-[9px] text-slate-500">
                  <span>1-5 dari 128 barang</span><span>‹ 1 2 3 … ›</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="absolute -bottom-6 left-4 w-56 rounded-lg bg-white p-3 text-slate-800 shadow-xl shadow-black/40 ring-1 ring-slate-200 xl:left-10">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold text-red-600">
          <AlertTriangle className="size-3.5" /> Stok di bawah minimum
          <span className="ml-auto rounded-full bg-red-50 px-1.5 text-[10px]">3</span>
        </p>
        {[["Baut M10", 20], ["Elektroda 3.2", 45], ["Kawat las", 60]].map(([n, w]) => (
          <div key={n} className="mt-2">
            <div className="flex justify-between text-[10px]"><span>{n}</span><span className="text-slate-500">{w}%</span></div>
            <div className="mt-0.5 h-1 rounded-full bg-slate-100"><div className="h-1 rounded-full bg-red-500" style={{ width: `${w}%` }} /></div>
          </div>
        ))}
      </div>
    </div>
  );
}
