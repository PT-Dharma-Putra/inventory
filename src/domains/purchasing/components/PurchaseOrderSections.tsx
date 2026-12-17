"use client";

import { useId, type ReactNode } from 'react';
import { formatAngka } from '@/domains/ppic/data/dokubah';
import { INTEGER_INPUT } from '@/shared/lib/input';
import { FIELD_ERROR, INPUT, LINE_CELL, LINE_INPUT } from '@/shared/components/form-styles';
import { PEMESAN, picPemesanText } from '../data/pembelian';
import { useCompanyProfile } from '../use-company-profile';
import type { purchaseOrderTotals } from '../po-totals';
import type { Supplier } from '../types';

const infoLabelClass = `${LINE_CELL} px-3 py-2 w-40 text-sm text-gray-800 align-top font-normal`;
const infoValueClass = `${LINE_CELL} px-3 py-2 text-sm text-gray-800 whitespace-normal`;
const sectionTitleClass = 'text-sm font-semibold text-gray-900 mb-3';
const inputClass = `${LINE_INPUT} min-w-40`;
const readOnlyClass = `${INPUT} bg-gray-50 text-right cursor-default`;
const totalLabelClass = 'text-sm text-gray-800';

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
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-16 gap-y-6">
      <section aria-label="Tujuan Pemesanan (Supplier)">
        <h3 className={sectionTitleClass}>Tujuan Pemesanan (Supplier)</h3>
        <div className="border-t border-l border-gray-300 rounded-sm overflow-x-auto">
          <table aria-label="Data supplier PO" className="w-full text-left border-collapse">
            <thead className="bg-gray-100"><tr>
              <th scope="row" className={`${LINE_CELL} px-3 py-2 w-40 text-sm font-semibold text-gray-900 text-left`}>Data Supplier</th>
              <td className={`${LINE_CELL} px-3 py-2 font-normal`}><div className="relative">{supplierControl}</div></td>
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
                <td className={infoValueClass}><input id={id} aria-label={picLabel} type="text" maxLength={191} value={pic} onChange={(event) => onPicChange(event.target.value)} className={inputClass} /></td>
              </tr>
            </tbody>
          </table>
        </div>
        {supplierError && <p role="alert" className={FIELD_ERROR}>{supplierError}</p>}
      </section>
      <section aria-label="Pemesan">
        <h3 className={sectionTitleClass}>Pemesan</h3>
        <div className="border-t border-l border-gray-300 rounded-sm overflow-x-auto">
          <table aria-label="Data pemesan PO" className="w-full text-left border-collapse">
            <thead className="bg-gray-100"><tr><th colSpan={2} className={`${LINE_CELL} px-3 py-2 text-sm font-semibold text-gray-900 text-center`}>{PEMESAN.nama}</th></tr></thead>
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
  return (
    <aside aria-label="Ringkasan total PO" className="rounded-lg border border-gray-200 bg-gray-50/60 p-4 space-y-3 lg:sticky lg:top-4">
      <div className={row}>
        <span className={totalLabelClass}>Total Harga Setelah Diskon</span>
        <div className="w-36 shrink-0"><input type="text" readOnly value={formatAngka(totals.subtotal)} aria-label="Total harga setelah diskon" className={readOnlyClass} /></div>
      </div>
      <div className={`${row} border-t border-gray-200 pt-3`}>
        <label htmlFor={`${id}-dpp`} className={`${totalLabelClass} whitespace-nowrap`}>DPP Lain</label>
        <div className="w-36 shrink-0"><input id={`${id}-dpp`} type="text" readOnly value={formatAngka(totals.dppLain)} className={readOnlyClass} /></div>
      </div>
      <div className={row}>
        <label htmlFor={`${id}-ppn`} className={`${totalLabelClass} whitespace-nowrap`}>PPN</label>
        <div className="flex items-center gap-2">
          <div className="w-16"><input id={`${id}-ppn`} type="text" inputMode="decimal" maxLength={6} aria-label={ppnLabel} value={ppn} onChange={(event) => onPpnChange(event.target.value)} className={`${INPUT} text-right`} /></div>
          <div className="w-36 shrink-0"><input type="text" readOnly value={formatAngka(totals.nilaiPpn)} aria-label="Nilai PPN" className={readOnlyClass} /></div>
        </div>
      </div>
      <div className={`${row} border-t border-gray-200 pt-3`}>
        <span className={totalLabelClass}>Total Harga Setelah PPN</span>
        <div className="w-36 shrink-0"><input type="text" readOnly value={formatAngka(totals.totalSetelahPpn)} aria-label="Total harga setelah PPN" className={readOnlyClass} /></div>
      </div>
      <div className={row}>
        <label htmlFor={`${id}-jasa`} className={totalLabelClass}>Jasa</label>
        <div className="w-36 shrink-0"><input id={`${id}-jasa`} {...INTEGER_INPUT} maxLength={jasaMaxLength} value={jasa} onChange={(event) => onJasaChange(event.target.value)} className={`${INPUT} text-right`} /></div>
      </div>
      <div className={`${row} border-t border-gray-300 pt-3`}>
        <span className={`${totalLabelClass} font-semibold`}>Grand Total</span>
        <div className="w-36 shrink-0"><input type="text" readOnly value={formatAngka(totals.grandTotal)} aria-label="Grand total" className={`${readOnlyClass} font-semibold`} /></div>
      </div>
    </aside>
  );
}
