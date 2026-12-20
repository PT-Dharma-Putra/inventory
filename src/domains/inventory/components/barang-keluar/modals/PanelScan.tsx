import { Camera, Plus, ScanLine } from "lucide-react";
import QrCameraScanner from "@/domains/inventory/components/QrCameraScanner";
import { roundQty } from "@/shared/lib/input";
import { barisTerisi } from "../form-utils";
import type { BarisForm } from "../types";
import type { useScanBarang } from "../useScanBarang";
import { Button } from '@/components/ui/button';

// Tombol scan/manual, kotak scan USB, kamera, dan ringkasan jumlah yang sudah discan.
export default function PanelScan({
  scan,
  baris,
  pengambilOk,
  onTambahManual,
  manualOnly = false,
}: {
  scan: ReturnType<typeof useScanBarang>;
  baris: BarisForm[];
  pengambilOk: boolean;
  onTambahManual: () => void;
  manualOnly?: boolean;
}) {
  const {
    scanOpen, scanValue, setScanValue, scanError, scanErrorN, setScanError, pendingScans, cameraOn, setCameraOn,
    lockedName, scanRef, bukaScan, tambahKode, onScanKey,
  } = scan;

  // Ringkasan: jumlah baris, dan total qty bila satuannya sama. Baris manual yang belum dipilih tidak dihitung.
  const terisi = barisTerisi(baris);
  const satuan = [...new Set(terisi.map((b) => b.unit))];
  const total = roundQty(terisi.reduce((n, b) => n + (Number(b.qty) || 0), 0));
  const ringkasan = terisi.length === 0 ? "" : satuan.length === 1
    ? `${terisi.length} barang · ${total} ${satuan[0] || "unit"}`
    : `${terisi.length} barang`;

  return (
    <>
  {/* Daftar barang yang keluar, diisi dengan scan QR barang atau input manual */}
  <div className="flex flex-wrap items-center gap-2">
    {!manualOnly && <Button type="button" onClick={bukaScan} disabled={!pengambilOk}>
      <ScanLine className="w-4 h-4" strokeWidth={2.5} />
      <span>Scan barang</span>
    </Button>}
    <Button type="button" onClick={onTambahManual} variant="outline" className="flex items-center justify-center gap-2">
      <Plus className="w-4 h-4" strokeWidth={2.5} />
      <span>Input manual</span>
    </Button>
    {ringkasan && <p className="ml-auto text-sm text-gray-700 font-medium">{ringkasan}</p>}
  </div>
  {!pengambilOk && (
    <p className="mt-2 text-xs text-gray-500">
      Isi nama pengambil dulu
    </p>
  )}
  {!manualOnly && pendingScans > 0 && (
    <p role="status" className="mt-2 text-xs text-gray-500">
      Membaca {pendingScans} scan barang...
    </p>
  )}

  {!manualOnly && scanOpen && (
    <div className="flex gap-2 mt-4">
      <div className="relative flex-1">
        <ScanLine className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          ref={scanRef}
          type="text"
          autoComplete="off"
          maxLength={191}
          value={scanValue}
          onChange={(e) => setScanValue(e.target.value)}
          onKeyDown={onScanKey}
          placeholder="Arahkan scanner ke QR barang..."
          aria-label="Hasil scan"
          className="w-full border-2 border-primary/30 rounded-lg py-3 pl-10 pr-4 text-sm text-gray-800 focus:outline-none focus:border-primary/60 focus:ring-2 focus:ring-primary/20"
        />
      </div>
      {/* Saat kamera sudah menyala tombol tetap bisa dipakai untuk mematikannya, walau nama pengambil kosong */}
      <button
        type="button"
        onClick={() => {
          setScanError("");
          setCameraOn((v) => !v);
        }}
        disabled={!pengambilOk && !cameraOn}
        aria-pressed={cameraOn}
        className={`flex items-center justify-center gap-2 px-4 border-2 rounded-lg text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed ${cameraOn ? "bg-primary-tint border-primary/30 text-primary" : "border-gray-300 text-gray-700 hover:bg-gray-50"}`}
      >
        <Camera className="w-4 h-4" />
        {cameraOn ? "Matikan kamera" : "Kamera"}
      </button>
    </div>
  )}
  {!manualOnly && cameraOn && (
    <div className="mt-4">
      <QrCameraScanner
        onScan={(code) => void tambahKode(code)}
        lockedLabel={lockedName}
        rejected={scanError !== ""}
        onFail={(message) => {
          setScanError(message);
          setCameraOn(false);
        }}
      />
    </div>
  )}
  {!manualOnly && scanError && (
    <p
      key={scanErrorN}
      role="alert"
      className="flash-ring fixed bottom-6 right-6 z-[70] max-w-sm p-3 bg-red-600 text-white text-sm rounded-lg shadow-lg"
    >
      {scanError}
    </p>
  )}
    </>
  );
}
