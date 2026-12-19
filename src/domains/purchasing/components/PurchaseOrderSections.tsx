"use client";

import { Fragment, useId, type ReactNode } from 'react';
import { formatAngka } from '@/domains/ppic/data/dokubah';
import { INTEGER_INPUT } from '@/shared/lib/input';
import { FIELD_ERROR, INPUT } from '@/shared/components/form-styles';
import StatusBadge from '@/shared/components/StatusBadge';
import { picPemesanText } from '../data/pembelian';
import { useCompanyProfile } from '../use-company-profile';
import type { purchaseOrderTotals } from '../po-totals';
import type { Pajak, Supplier } from '../types';

const totalLabelClass = 'text-sm text-gray-600';

export function PajakBadge({ pajak }: { pajak?: Pajak }) {
  return pajak ? <StatusBadge tone={pajak === 'PKP' ? 'green' : 'gray'}>{pajak === 'PKP' ? 'PKP' : 'Non-PKP'}</StatusBadge> : null;
}

// Kartu pihak PO (Supplier / Penerima), dipakai detail dan form. Nilai kosong tampil "-".
export function PartyCard({ title, name, badge, rows, error }: {
  title: string;
  name: ReactNode;
  badge?: ReactNode;
  rows: readonly (readonly [string, ReactNode])[];
  error?: string;
}) {
  return (
    <section aria-label={title} className="min-w-0">
      <h3 className="mb-2 text-sm font-semibold text-gray-900">{title}</h3>
      <div className="rounded-lg border border-gray-200 bg-white px-4 py-3">
        <div className="mb-2 flex flex-wrap items-center gap-2 text-sm font-semibold text-gray-900 break-words">{name}{badge}</div>
        <dl className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1.5 text-sm">
          {rows.map(([label, value]) => <Fragment key={label}>
            <dt className="text-xs text-gray-500">{label}</dt>
            <dd className="break-words text-gray-900">{value === '' || value == null ? '-' : value}</dd>
          </Fragment>)}
        </dl>
      </div>
      {error && <p role="alert" className={FIELD_ERROR}>{error}</p>}
    </section>
  );
}

export function PurchaseOrderParties({ supplier, supplierControl, supplierError, pic, onPicChange, picId, picLabel = 'PIC / Telp', projectLabel = 'Proyek', project }: {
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
      <PartyCard
        title="Supplier"
        name={<div className="relative min-w-40 flex-1 font-normal">{supplierControl}</div>}
        badge={supplier && <PajakBadge pajak={supplier.pajak} />}
        error={supplierError}
        rows={[
          ['NPWP', supplier?.npwp],
          ['Alamat', supplier?.address],
          ['Telepon', supplier?.phone],
          ['PIC', <input key="pic" id={id} aria-label={picLabel} type="text" maxLength={191} value={pic} onChange={(event) => onPicChange(event.target.value)} className={`${INPUT} min-w-40`} />],
          ['Rekening', supplier?.bank],
        ]}
      />
      <PartyCard
        title="Penerima"
        name={profile?.name}
        rows={[
          ['NPWP', profile?.npwp],
          ['Alamat kirim', profile?.address],
          [projectLabel, project],
          ['PIC', picPemesanText(profile?.poPic ?? null)],
          ...(profile?.phone ? [['Telepon', profile.phone] as const] : []),
        ]}
      />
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
        <span className={totalLabelClass}>Subtotal</span>
        <span aria-label="Subtotal" className={value}>{formatAngka(totals.subtotal)}</span>
      </div>
      <div className={row}>
        <span className={totalLabelClass}>DPP</span>
        <span aria-label="DPP" className={value}>{formatAngka(totals.dppLain)}</span>
      </div>
      <div className={row}>
        <label htmlFor={`${id}-ppn`} className={totalLabelClass}>PPN (%)</label>
        <div className="flex min-w-0 items-center gap-2">
          <input id={`${id}-ppn`} type="text" inputMode="decimal" maxLength={6} aria-label={ppnLabel} value={ppn} onChange={(event) => onPpnChange(event.target.value)} className={`${INPUT} w-16 text-right`} />
          <span aria-label="Nilai PPN" className={`${value} min-w-20`}>{formatAngka(totals.nilaiPpn)}</span>
        </div>
      </div>
      <div className={row}>
        <span className={totalLabelClass}>Setelah PPN</span>
        <span aria-label="Setelah PPN" className={value}>{formatAngka(totals.totalSetelahPpn)}</span>
      </div>
      <div className={row}>
        <label htmlFor={`${id}-jasa`} className={totalLabelClass}>Jasa</label>
        <input id={`${id}-jasa`} {...INTEGER_INPUT} maxLength={jasaMaxLength} value={jasa} onChange={(event) => onJasaChange(event.target.value)} className={`${INPUT} w-36 text-right`} />
      </div>
      <div className={`${row} border-t border-gray-200 pt-3`}>
        <span className="text-sm font-semibold text-gray-900">Total</span>
        <span aria-label="Total" className="text-right text-lg font-semibold tabular-nums text-gray-900">{formatAngka(totals.grandTotal)}</span>
      </div>
    </aside>
  );
}
