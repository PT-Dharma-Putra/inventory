"use client";

import DataTable from '@/shared/components/DataTable';
import React, { useEffect, useRef } from 'react';
import { useCan } from '@/domains/auth/user-context';
import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { useParams } from 'next/navigation';
import { formatAngka } from '@/domains/ppic/data/dokubah';
import { AKSI_LABEL, fetchPermintaan, rekap_pembelian_path, revisiPath, statusTampilanPermintaan, type PermintaanPembelian } from '@/domains/ppic/data/pembelian';
import { useApiData } from '@/shared/lib/use-api-data';
import { getPurchaseRequestMapping } from '@/domains/purchasing/api';
import StatusBadge, { type BadgeTone } from '@/shared/components/StatusBadge';
import type { ApprovalStatus } from '@/domains/ppic/types';
import { formatDate, formatDateTime } from '@/shared/lib/format-date';
import PageTitle from '@/shared/components/PageTitle';
import { DetailCard } from '@/shared/components/DetailFields';

const STATUS_TONE: Record<ApprovalStatus, BadgeTone> = {
  pending: 'amber',
  approved: 'green',
  rejected: 'red',
  revision_requested: 'blue',
  cancelled: 'gray',
};

const dividerClass = 'border-t border-gray-200 my-6';

function Lampiran({ label, file }: { label: string; file?: string }) {
  return (
    <div className="flex items-center gap-6">
      <span className="w-32 shrink-0 text-sm text-gray-500">{label}</span>
      {file ? (
        <span className="px-4 py-1 rounded-full bg-slate-200 text-sm text-gray-800">{file}</span>
      ) : (
        <span className="text-sm text-gray-400 italic">Tidak ada lampiran</span>
      )}
    </div>
  );
}

// `actions` mengganti tampilan status dengan tombol aksi dan `sections` menambah bagian
// (mis. daftar PO) di detail; dipakai halaman peninjauan PPIC dan Purchasing.
export default function PermintaanPembelianPPIC({ backPath = rekap_pembelian_path, title = 'Permintaan pembelian', actions, sections, detailBarang, showApprovalHistory = true }: { backPath?: string; title?: string; actions?: (permintaan: PermintaanPembelian, reload: () => void) => React.ReactNode; sections?: (permintaan: PermintaanPembelian) => React.ReactNode; detailBarang?: (permintaan: PermintaanPembelian) => React.ReactNode; showApprovalHistory?: boolean }) {
  const { id } = useParams<{ id: string }>();
  const canResubmit = useCan('purchase-request.create');
  const canSeeRealisasi = useCan('purchase-request.approve');
  const { data: permintaan, loading, error, reload } = useApiData(() => fetchPermintaan(id), id, 'Gagal memuat permintaan pembelian.');
  const { data: mapping, reload: reloadMapping } = useApiData(
    () => canSeeRealisasi ? getPurchaseRequestMapping(id) : Promise.resolve(null),
    `mapping|${id}|${canSeeRealisasi}`,
    'Gagal memuat qty realisasi.',
  );

  // Detail ikut menyegarkan diri saat Purchasing mengubah PO atau status.
  const reloadRef = useRef(reload);
  const reloadMappingRef = useRef(reloadMapping);
  useEffect(() => {
    reloadRef.current = reload;
    reloadMappingRef.current = reloadMapping;
  });
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') {
        reloadRef.current();
        reloadMappingRef.current();
      }
    };
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  const header = (status?: { api: ApprovalStatus; label: string }) => (
    <PageTitle title={title} back={{ href: backPath }} badge={status && <StatusBadge tone={STATUS_TONE[status.api]}>{status.label}</StatusBadge>} />
  );

  if (!permintaan) {
    return (
      <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
        {header()}
        <div className="bg-white px-6 py-10 text-center text-gray-400 italic">
          {loading ? 'Memuat data...' : error || 'Permintaan pembelian tidak ditemukan.'}
        </div>
      </div>
    );
  }

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
      {header({ api: statusTampilanPermintaan(permintaan.statusApi, permintaan.bagian), label: permintaan.status })}

      <div>
        <DetailCard items={[
          ['Bagian/Sub bagian', permintaan.bagian],
          ['Nama', permintaan.nama],
          ['Jabatan', permintaan.jabatan],
          ['Tanggal Pengajuan', formatDate(permintaan.tanggal)],
        ]} />

        {detailBarang ? detailBarang(permintaan) : (<>
        {/* Detail barang */}
        <h2 className="mb-2 text-sm font-semibold text-gray-900">Detail Barang</h2>
        <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
          <DataTable
            columns={[
              { key: 'no', label: 'No.', width: '56px', render: (b) => `${permintaan.barang.indexOf(b) + 1}.` },
              { key: 'namaBarang', label: 'Nama Barang', grow: true, render: (b) => <span className="font-medium text-gray-800">{b.namaBarang}</span> },
              { key: 'qty', label: 'QTY', align: 'right', render: (b) => formatAngka(b.qty) },
              ...(canSeeRealisasi ? [{ key: 'realisasi', label: 'Qty Realisasi', align: 'right' as const, render: (b: (typeof permintaan.barang)[number]) => mapping ? formatAngka(mapping.lines.find((line) => line.lineIndex === permintaan.barang.indexOf(b))?.mappedQty ?? 0) : '-' }] : []),
              { key: 'satuan', label: 'Satuan' },
              { key: 'proyek', label: 'Proyek' },
              { key: 'noSpk', label: 'No SPK', render: (b) => b.noSpk || '-' },
            ]}
            rows={permintaan.barang}
            rowKey={(b) => `${b.namaBarang}-${permintaan.barang.indexOf(b)}`}
            empty="Belum ada barang pada permintaan ini."
          />
        </div>

        </>)}

        {sections?.(permintaan)}

        <hr className={dividerClass} />

        {/* Lampiran */}
        <h2 className="mb-2 text-sm font-semibold text-gray-900">Lampiran</h2>
        <div className="flex flex-col gap-2">
          <Lampiran label="Rekap Dokubah" file={permintaan.lampiranRekapDokubah} />
          <Lampiran label="Kartu Stok" file={permintaan.lampiranKartuStok} />
        </div>

        {showApprovalHistory && (permintaan.riwayat?.length ?? 0) > 0 && (
          <>
            <hr className={dividerClass} />
            <h2 className="mb-2 text-sm font-semibold text-gray-900">Riwayat Persetujuan</h2>
            <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
              <DataTable
                columns={[
                  { key: 'tanggal', label: 'Tanggal', render: (r) => formatDateTime(r.createdAt) },
                  { key: 'cycle', label: 'Putaran', align: 'center', render: (r) => r.cycle },
                  { key: 'action', label: 'Aksi', align: 'center', className: 'font-medium text-gray-800', render: (r) => AKSI_LABEL[r.action] ?? r.action },
                  { key: 'oleh', label: 'Oleh', render: (r) => (
                    <>
                      <div>{r.actorName ?? r.actor?.name ?? '-'}</div>
                      {(r.actor?.position || r.actor?.department) && (
                        <div className="text-xs text-gray-500">
                          {[r.actor.position, r.actor.department].filter(Boolean).join(' / ')}
                        </div>
                      )}
                    </>
                  ) },
                  { key: 'note', label: 'Catatan', grow: true, render: (r) => r.note ?? '-' },
                ]}
                rows={permintaan.riwayat ?? []}
                rowKey={(r) => r.id}
              />
            </div>
          </>
        )}
      </div>

      {/* Halaman peninjauan menyediakan tombol keputusan sesuai tahap melalui `actions`. */}
      <div className="flex flex-wrap items-center justify-end gap-4 mt-8">
        {actions?.(permintaan, reload) ?? (
          <>
            <p className="text-sm text-gray-600">Status permintaan: <span className="font-bold text-gray-900">{permintaan.status}</span></p>
            {canResubmit && permintaan.statusApi === 'revision_requested' && (
              <Link href={revisiPath(permintaan.id)} className={buttonVariants()}>
                Perbaiki dan Kirim Ulang
              </Link>
            )}
          </>
        )}
      </div>
    </div>
  );
}
