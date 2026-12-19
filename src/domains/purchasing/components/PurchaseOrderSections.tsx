"use client";

import { useId, type ReactNode } from 'react';
import { formatAngka } from '@/domains/ppic/data/dokubah';
import { INTEGER_INPUT } from '@/shared/lib/input';
import { FIELD_ERROR, INPUT } from '@/shared/components/form-styles';
import { PEMESAN, picPemesanText } from '../data/pembelian';
import { useCompanyProfile } from '../use-company-profile';
import type { purchaseOrderTotals } from '../po-totals';
import type { Supplier } from '../types';

const cellClass = 'px-4 py-2.5 border-b border-gray-100';
const infoLabelClass = `${cellClass} w-28 sm:w-40 text-xs text-gray-500 align-top font-normal`;
const infoValueClass = `${cellClass} text-sm text-gray-900 whitespace-normal break-words`;
const sectionTitleClass = 'mb-2 text-sm font-semibold text-gray-900';
const boxClass = 'overflow-x-auto rounded-lg border border-gray-200 bg-white';
const totalLabelClass = 'text-sm text-gray-600';

export function PurchaseOrderParties({ supplier, supplierControl, supplierError, pic, onPicChange, picId, picLabel = 'PIC / Telp', projectLabel = 'Kebutuhan Proyek', project }: {
  supplier: Supplier | null;
  supplierControl: ReactNode;
  supplierError?: string;
  pic: string;
  onPicChange: (value: string) => void;
  picId?: string;
  picLabel?: string;
  projectLabel?: string;
  project: ReactNode;
}) {
  const generatedId = useId();
  const id = picId ?? `${generatedId}-pic`;
  const { data: profile } = useCompanyProfile();
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <section aria-label="Tujuan Pemesanan (Supplier)" className="min-w-0">
        <h3 className={sectionTitleClass}>Tujuan Pemesanan (Supplier)</h3>
        <div className={boxClass}>
          <table aria-label="Data supplier PO" className="w-full text-left border-collapse">
            <thead><tr>
              <th scope="row" className={`${infoLabelClass} !text-sm !text-gray-900 font-semibold`}>Data Supplier</th>
              <td className={`${cellClass} font-normal`}><div className="relative min-w-40">{supplierControl}</div></td>
            </tr></thead>
            <tbody>
              {[
                ['Nama Perusahaan', supplier?.name],
                ['Alamat / Telp', supplier && `${supplier.address} / ${supplier.phone}`],
                ['NPWP', supplier?.npwp],
                ['No A/C (Bank)', supplier?.bank],
              ].map(([label, value]) => <tr key={label}>
                <th scope="row" className={infoLabelClass}>{label}</th>
                <td className={infoValueClass}>{value}</td>
              </tr>)}
              <tr>
                <th scope="row" className={infoLabelClass}><label htmlFor={id}>PIC / Telp</label></th>
                <td className={infoValueClass}><input id={id} aria-label={picLabel} type="text" maxLength={191} value={pic} onChange={(event) => onPicChange(event.target.value)} className={`${INPUT} min-w-40`} /></td>
              </tr>
            </tbody>
          </table>
        </div>
        {supplierError && <p role="alert" className={FIELD_ERROR}>{supplierError}</p>}
      </section>
      <section aria-label="Pemesan" className="min-w-0">
        <h3 className={sectionTitleClass}>Pemesan</h3>
        <div className={boxClass}>
          <table aria-label="Data pemesan PO" className="w-full text-left border-collapse">
            <thead><tr><th colSpan={2} className={`${cellClass} text-sm font-semibold text-gray-900`}>{PEMESAN.nama}</th></tr></thead>
            <tbody>
              <tr><th scope="row" className={infoLabelClass}>NPWP</th><td className={infoValueClass}>{PEMESAN.npwp}</td></tr>
              <tr><th scope="row" className={infoLabelClass}>Alamat Pengiriman</th><td className={infoValueClass}>{PEMESAN.alamatPengiriman}</td></tr>
              <tr><th scope="row" className={infoLabelClass}>{projectLabel}</th><td className={infoValueClass}>{project}</td></tr>
              <tr><th scope="row" className={infoLabelClass}>PIC / Telp</th><td className={infoValueClass}>{picPemesanText(profile?.poPic ?? null) || '-'}</td></tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function PurchaseOrderTotalsSection({ totals, ppn, onPpnChange, jasa, onJasaChange, ppnLabel = 'PPN (persen)', jasaMaxLength = 9 }: {
  totals: ReturnType<typeof purchaseOrderTotals>;
  ppn: string;
  onPpnChange: (value: string) => void;
  jasa: string;
  onJasaChange: (value: string) => void;
  ppnLabel?: string;
  jasaMaxLength?: number;
}) {
  const id = useId();
  // Ringkasan vertikal: di lg+ menempel di kanan tabel barang supaya total selalu terlihat (lihat pembungkus di form).
  const row = 'flex items-center justify-between gap-3';
  const value = 'text-right text-sm font-medium tabular-nums text-gray-900';
  return (
    <aside aria-label="Ringkasan total PO" className="space-y-3 rounded-lg border border-gray-200 bg-white p-4 lg:sticky lg:top-4">
      <div className={row}>
        <span className={totalLabelClass}>Total Harga Setelah Diskon</span>
        <span aria-label="Total harga setelah diskon" className={value}>{formatAngka(totals.subtotal)}</span>
      </div>
      <div className={row}>
        <span className={totalLabelClass}>DPP Lain</span>
        <span aria-label="DPP Lain" className={value}>{formatAngka(totals.dppLain)}</span>
      </div>
      <div className={row}>
        <label htmlFor={`${id}-ppn`} className={totalLabelClass}>PPN (%)</label>
        <div className="flex min-w-0 items-center gap-2">
          <input id={`${id}-ppn`} type="text" inputMode="decimal" maxLength={6} aria-label={ppnLabel} value={ppn} onChange={(event) => onPpnChange(event.target.value)} className={`${INPUT} w-16 text-right`} />
          <span aria-label="Nilai PPN" className={`${value} min-w-20`}>{formatAngka(totals.nilaiPpn)}</span>
        </div>
      </div>
      <div className={row}>
        <span className={totalLabelClass}>Total Harga Setelah PPN</span>
        <span aria-label="Total harga setelah PPN" className={value}>{formatAngka(totals.totalSetelahPpn)}</span>
      </div>
      <div className={row}>
        <label htmlFor={`${id}-jasa`} className={totalLabelClass}>Jasa</label>
        <input id={`${id}-jasa`} {...INTEGER_INPUT} maxLength={jasaMaxLength} value={jasa} onChange={(event) => onJasaChange(event.target.value)} className={`${INPUT} w-36 text-right`} />
      </div>
      <div className={`${row} border-t border-gray-200 pt-3`}>
        <span className="text-sm font-semibold text-gray-900">Grand Total</span>
        <span aria-label="Grand total" className="text-right text-lg font-semibold tabular-nums text-gray-900">{formatAngka(totals.grandTotal)}</span>
      </div>
    </aside>
  );
}
