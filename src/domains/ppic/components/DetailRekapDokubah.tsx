"use client";

import StatusBadge, { type BadgeTone } from '@/shared/components/StatusBadge';
import DataTable from '@/shared/components/DataTable';
import React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { formatAngka, formatRupiah, rekap_dokubah_path } from '@/domains/ppic/data/dokubah';
import { getDokubah } from '@/domains/ppic/api';
import { useApiData } from '@/shared/lib/use-api-data';

type StatusMaterial = 'Aman' | 'Habis' | 'Overbudget';

const readOnlyFieldClass = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 bg-gray-50 placeholder:text-gray-400 cursor-default focus:outline-none';
const orangeButtonClass = 'min-w-24 px-8 py-2.5 bg-primary text-white font-semibold rounded-xl hover:bg-primary/90 shadow-sm shadow-orange-500/20 transition-all text-sm text-center';

const STATUS_TONE: Record<StatusMaterial, BadgeTone> = { Aman: 'green', Habis: 'amber', Overbudget: 'red' };

// Sisa kuota minus berarti pengambilan sudah melebihi kuota dokubah
const getStatusMaterial = (sisaKuota: number): StatusMaterial => {
  if (sisaKuota < 0) return 'Overbudget';
  return sisaKuota === 0 ? 'Habis' : 'Aman';
};

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="w-48 shrink-0 text-sm font-medium text-gray-800">{label}</label>
      <span className="text-gray-800">:</span>
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
}

export default function DetailRekapDokubahPPIC() {
  const { id } = useParams<{ id: string }>();
  const { data: dokubah, loading, error } = useApiData(() => getDokubah(Number(id)), id, 'Gagal memuat Dokubah.');

  const header = (
    <div className="flex items-center gap-3 mb-6">
      <Link href={rekap_dokubah_path} aria-label="Kembali ke Rekap Dokubah" className="text-gray-800 hover:opacity-70 transition-opacity">
        <ArrowLeft className="w-5 h-5" strokeWidth={2.5} />
      </Link>
      <h1 className="text-xl font-extrabold text-black tracking-wide uppercase">DETAIL REKAP DOKUBAH</h1>
    </div>
  );

  if (!dokubah) {
    return (
      <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
        {header}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 px-6 py-10 text-center text-gray-400 italic">
          {loading ? 'Memuat data...' : error || 'Rekap Dokubah tidak ditemukan.'}
        </div>
      </div>
    );
  }

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
      {header}

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        {/* Info SPK */}
        <div className="flex flex-col gap-3 max-w-lg mb-8">
          <Field id="detail-rekap-spk" label="Rincian Realisasi Material">
            <input
              id="detail-rekap-spk"
              type="text"
              readOnly
              value={`${dokubah.noSpk} / ${dokubah.client}`}
              placeholder="No. SPK / Nama Proyek"
              className={readOnlyFieldClass}
            />
          </Field>
          <Field id="detail-rekap-pj" label="Penanggung Jawab">
            <input id="detail-rekap-pj" type="text" readOnly value={dokubah.penanggungJawab ?? '-'} className={readOnlyFieldClass} />
          </Field>
        </div>

        {/* Tabel realisasi material */}
        <div className="overflow-x-auto">
          <DataTable
            columns={[
              { key: 'no', label: 'No.', width: '56px', render: (b) => dokubah.bahan.indexOf(b) + 1 },
              { key: 'kodeBarang', label: 'Kode Material', className: 'font-semibold text-gray-900' },
              { key: 'namaBahan', label: 'Nama Item / Bahan' },
              { key: 'kuota', label: 'Kuota Dokubah Awal', render: (b) => `${formatAngka(b.kuota)} ${b.satuan}` },
              { key: 'realisasi', label: 'Realisasi Pengambilan', render: (b) => `${formatAngka(b.realisasi)} ${b.satuan}` },
              { key: 'sisa', label: 'Sisa Anggaran', render: (b) => {
                const sisaKuota = b.kuota - b.realisasi;
                return <span className={sisaKuota < 0 ? 'text-red-600 font-semibold' : undefined}>{formatRupiah(sisaKuota * b.hargaSatuan)}</span>;
              } },
              { key: 'status', label: 'Status', render: (b) => {
                const status = getStatusMaterial(b.kuota - b.realisasi);
                return <StatusBadge tone={STATUS_TONE[status]}>{status}</StatusBadge>;
              } },
            ]}
            rows={dokubah.bahan}
            rowKey={(b) => b.kodeBarang}
            empty="Belum ada material pada Dokubah ini."
          />
        </div>

        <div className="flex justify-end mt-10">
          <Link href={rekap_dokubah_path} className={orangeButtonClass}>Kembali</Link>
        </div>
      </div>
    </div>
  );
}
