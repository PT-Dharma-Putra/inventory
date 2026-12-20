"use client";

import { useEffect, useState } from 'react';
import { Camera, ListPlus, Plus, Printer, ScanLine } from 'lucide-react';
import { useDirty, useGuardedClose } from '@/shared/hooks/useUnsavedChanges';
import Modal from '@/shared/components/Modal';
import SearchableSelect from '@/shared/components/SearchableSelect';
import QrCameraScanner from '../QrCameraScanner';
import BarisBarangMasukTable from './BarisBarangMasukTable';
import DatePicker from '@/shared/components/DatePicker';
import { FIELD_GRID, FORM_ERROR, FORM_FOOTER, INPUT, LABEL } from '@/shared/components/form-styles';
import { qtyLolos, useFormBarangMasuk, type SaveBarangMasuk } from './useFormBarangMasuk';
import { formatDate } from '@/shared/lib/format-date';
import { PreviewFields } from '@/shared/components/PreviewSummary';
import { Button } from '@/components/ui/button';

const angka = (value: number) => value.toLocaleString('id-ID', { maximumFractionDigits: 3 });

function WaktuSekarang() {
  const [waktu, setWaktu] = useState('');
  useEffect(() => {
    const update = () => setWaktu(new Date().toLocaleTimeString('id-ID', {
      timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', second: '2-digit',
    }));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, []);
  return <p className="text-xs text-gray-900">Waktu Sekarang <span className="font-mono font-semibold">{waktu}</span></p>;
}

export default function FormBarangMasukModal({ onClose, onSave }: { onClose: () => void; onSave: SaveBarangMasuk }) {
  const { scanRef, ...f } = useFormBarangMasuk(onSave);
  const { dirty } = useDirty({ po: f.po?.id, tanggal: f.tanggal, baris: f.baris });
  const guardedClose = useGuardedClose(dirty, onClose);
  const totalKedatangan = f.baris.reduce((n, row) => n + (Number(row.qtyArrived) || 0), 0);
  const totalLolos = f.baris.reduce((n, row) => n + qtyLolos(row), 0);
  const totalGagal = f.baris.reduce((n, row) => n + (Number(row.qtyGagal) || 0), 0);
  const visibleError = f.error || (!f.preview ? f.poError : '');

  return (
    <Modal title={f.preview ? 'Preview barang masuk' : 'Form barang masuk'} size="xl" onClose={() => { if (!f.saving) void guardedClose(); }}>
      <form noValidate onSubmit={(event) => { event.preventDefault(); f.openPreview(false); }}>
        <fieldset disabled={f.saving} className="min-w-0 border-0 p-0 m-0">
          <p className="mb-4 text-sm text-gray-500">Jumlah Barang {f.baris.length}</p>
          <p id="barang-masuk-qc-note" className="mb-5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            <strong>Catatan:</strong> Hanya barang lolos QC yang menambah stok.
          </p>

          {!f.preview && (
            <div className={`${FIELD_GRID} mb-6`}>
              <div className="sm:col-span-2">
                <span className={LABEL}>Nomor PO</span>
                <SearchableSelect value={f.po ? String(f.po.id) : ''} options={f.pilihanPo}
                  onChange={f.pilihPo} pending={f.poLoading}
                  aria-label="Nomor PO" placeholder="Pilih PO yang sudah disubmit" emptyText="PO tidak tersedia" className={INPUT} />
              </div>
              <div>
                <label htmlFor="barang-masuk-tanggal" className={LABEL}>Tanggal</label>
                <DatePicker id="barang-masuk-tanggal" value={f.tanggal} onChange={f.setTanggal} className="h-10 w-full justify-start" />
              </div>
              {f.po && (
                <div>
                  <span className={LABEL}>No. SPK</span>
                  <span className="text-sm font-semibold text-gray-900 break-words">{f.spkPo || '-'}</span>
                </div>
              )}
            </div>
          )}

          {!f.preview && (
            <>
              <div className="flex flex-wrap gap-2 max-md:*:h-11">
                <Button type="button" disabled={!f.po || f.poLoading} onClick={f.bukaScan}>
                  <ScanLine className="w-4 h-4" /> Scan Barang
                </Button>
                <Button type="button" disabled={!f.po || f.poLoading} onClick={f.tambahManual} variant="outline">
                  <Plus className="w-4 h-4" /> Input Manual
                </Button>
                <Button type="button" disabled={!f.po || f.poLoading} onClick={f.muatSisaPo} variant="outline">
                  <ListPlus className="w-4 h-4" /> Muat sisa PO
                </Button>
              </div>
              {!f.po && <p className="mt-2 text-xs text-gray-500">Pilih PO dulu</p>}
              {f.scanOpen && (
                <div className="flex flex-wrap gap-2 mt-4">
                  <input ref={scanRef} type="text" aria-label="Hasil scan" value={f.scanValue} autoComplete="off" maxLength={191}
                    placeholder="Arahkan scanner ke QR barang..."
                    onChange={(event) => { f.setScanValue(event.target.value); f.setScanError(''); }}
                    onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); f.bacaInputScan(); } }}
                    className={`${INPUT} flex-1 min-w-40 border-2 border-primary/30`} />
                  <Button type="button" onClick={f.bacaInputScan} variant="outline">Baca Kode</Button>
                  <Button type="button" aria-pressed={f.cameraOn} onClick={() => { f.setScanError(''); f.setCameraOn((current) => !current); }} variant="outline">
                    <Camera className="w-4 h-4" /> {f.cameraOn ? 'Matikan kamera' : 'Kamera'}
                  </Button>
                </div>
              )}
              {f.cameraOn && <div className="mt-4"><QrCameraScanner onScan={(code) => void f.readCode(code)} lockedLabel={f.lockedName} rejected={!!f.scanError}
                onFail={(message) => { f.setScanError(message); f.setCameraOn(false); }} /></div>}
              {f.pendingScans > 0 && <p role="status" className="mt-2 text-xs text-gray-500">Membaca {f.pendingScans} scan barang...</p>}
              {f.scanError && <p key={f.scanErrorN} role="alert" className={`${FORM_ERROR} flash-fail border border-red-200 mt-3`}>{f.scanError}</p>}
            </>
          )}

          {f.preview ? (
            <div className="flex flex-col gap-5 lg:flex-row lg:gap-6">
              <aside className="w-full shrink-0 self-start rounded-lg border border-gray-200 bg-gray-50/60 p-4 lg:w-80">
                <p className="mb-3 text-sm text-gray-500">Periksa semua barang sebelum disimpan.</p>
                <PreviewFields columns={1} items={[
                  { label: 'Supplier / PO', value: (
                    <>
                      {[...new Set(f.baris.map((row) => row.supplierName))].join(', ')}
                      <span className="ml-2 text-xs font-normal text-gray-500">{[...new Set(f.baris.map((row) => row.poNumber))].join(', ')}</span>
                    </>
                  ) },
                  { label: 'Tanggal', value: formatDate(f.tanggal) },
                ]} />
                <div className="mt-3 space-y-1 border-t border-gray-200 pt-3 text-sm text-gray-900">
                  <div className="flex justify-between"><span>Kedatangan</span><span className="tabular-nums">{angka(totalKedatangan)}</span></div>
                  <div className="flex justify-between font-semibold text-emerald-700"><span>Lolos (masuk stok)</span><span className="tabular-nums">{angka(totalLolos)}</span></div>
                  <div className={`flex justify-between font-semibold ${totalGagal > 0 ? 'text-red-600' : 'text-gray-500'}`}><span>Tidak lolos (retur)</span><span className="tabular-nums">{angka(totalGagal)}</span></div>
                </div>
              </aside>
              <div className="min-w-0 flex-1">
                <h3 className="mb-2 text-sm font-semibold text-gray-900">Barang <span className="font-normal text-gray-500">({f.baris.length})</span></h3>
                <BarisBarangMasukTable f={f} />
              </div>
            </div>
          ) : (
            <>
              <BarisBarangMasukTable f={f} />
            </>
          )}
          {visibleError && <p role="alert" className={`${FORM_ERROR} mt-4`}>{visibleError}</p>}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-4 border-t border-gray-200 pt-4 max-md:sticky max-md:bottom-0 max-md:z-10 max-md:bg-white max-md:pb-1">
            <div className="max-md:hidden"><WaktuSekarang /></div>
            <div className={`${FORM_FOOTER} ml-auto border-0 pt-0 max-md:*:h-11 max-md:w-full`}>
              {f.preview ? (
                <>
                  <Button type="button" disabled={f.saving} onClick={f.kembaliEdit} variant="outline">Kembali Edit</Button>
                  <Button type="button" disabled={f.saving} onClick={() => void f.confirmSave()}>
                    {f.printAfter && <Printer className="w-4 h-4" />}
                    {f.saving ? 'Menyimpan...' : f.printAfter ? 'Konfirmasi + Cetak' : 'Konfirmasi Simpan'}
                  </Button>
                </>
              ) : (
                <>
                  <Button type="submit" disabled={f.pendingScans > 0} variant="outline">Simpan</Button>
                  <Button type="button" disabled={f.pendingScans > 0} onClick={() => f.openPreview(true)}>
                    <Printer className="w-4 h-4" /> Simpan + Cetak
                  </Button>
                </>
              )}
            </div>
          </div>
        </fieldset>
      </form>
    </Modal>
  );
}
