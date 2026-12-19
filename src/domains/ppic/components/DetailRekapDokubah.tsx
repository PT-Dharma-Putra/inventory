"use client";

import StatusBadge, { type BadgeTone } from '@/shared/components/StatusBadge';
import DataTable from '@/shared/components/DataTable';
import React from 'react';
import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { useParams } from 'next/navigation';
import { formatAngka, formatRupiah, rekap_dokubah_path } from '@/domains/ppic/data/dokubah';
import { getDokubah } from '@/domains/ppic/api';
import { useApiData } from '@/shared/lib/use-api-data';
import PageTitle from '@/shared/components/PageTitle';
import { DetailCard } from '@/shared/components/DetailFields';

type StatusMaterial = 'Aman' | 'Habis' | 'Overbudget';


const STATUS_TONE: Record<StatusMaterial, BadgeTone> = { Aman: 'green', Habis: 'amber', Overbudget: 'red' };

// Sisa kuota minus berarti pengambilan sudah melebihi kuota dokubah
const getStatusMaterial = (sisaKuota: number): StatusMaterial => {
  if (sisaKuota < 0) return 'Overbudget';
  return sisaKuota === 0 ? 'Habis' : 'Aman';
};

export default function DetailRekapDokubahPPIC() {
  const { id } = useParams<{ id: string }>();
  const { data: dokubah, loading, error } = useApiData(() => getDokubah(Number(id)), id, 'Gagal memuat Dokubah.');

  const header = (
    <PageTitle title="Detail rekap dokubah" back={{ href: rekap_dokubah_path, label: 'Kembali ke Rekap Dokubah' }} />
  );

  if (!dokubah) {
    return (
      <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
        {header}
        <div className="bg-white px-6 py-10 text-center text-gray-400 italic">
          {loading ? 'Memuat data...' : error || 'Rekap Dokubah tidak ditemukan.'}
        </div>
      </div>
    );
  }

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
      {header}

      <div className="bg-white">
        {/* Info SPK */}
        <DetailCard items={[
          ['No. SPK', dokubah.noSpk],
          ['Nama Proyek', dokubah.client],
          ['Penanggung Jawab', dokubah.penanggungJawab],
        ]} />

        {/* Tabel realisasi material */}
        <div className="overflow-x-auto">
          <DataTable
            columns={[
              { key: 'no', label: 'No.', width: '56px', render: (b) => dokubah.bahan.indexOf(b) + 1 },
              { key: 'kodeBarang', label: 'Kode Material', className: 'font-medium text-gray-800' },
              { key: 'namaBahan', label: 'Nama Item / Bahan', grow: true },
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
          <Link href={rekap_dokubah_path} className={buttonVariants()}>Kembali</Link>
        </div>
      </div>
    </div>
  );
}
