"use client";

import DataTable from '@/shared/components/DataTable';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { escapeHtml } from '@/shared/lib/escape-html';
import React from 'react';
import { useCan } from '@/domains/auth/user-context';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Edit2 } from 'lucide-react';
import { dokubah_path, editMaterialPath, formatAngka, formatRupiah, viewDokubahPath } from '@/domains/ppic/data/dokubah';
import { approveDokubah, getDokubah, rejectDokubah, submitDokubah } from '@/domains/ppic/api';
import type { DokubahItem } from '@/domains/ppic/data/dokubah';
import { PrintPdfButton } from '@/shared/components/Tombol';
import { ApiError } from '@/shared/lib/api-client';
import { useApiData } from '@/shared/lib/use-api-data';
import SearchableSelect from '@/shared/components/SearchableSelect';
import { useDokubahSearch } from '@/domains/ppic/use-dokubah-search';
import { cetakHtml } from '@/shared/lib/print-html';
import { formatDate, formatDateTime } from '@/shared/lib/format-date';

const fieldClass = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors';
const readOnlyFieldClass = `${fieldClass} bg-gray-50 cursor-default`;
const cardClass = 'bg-white rounded-xl border border-gray-100 shadow-md p-6 min-h-32';


function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="w-36 shrink-0 text-sm font-medium text-gray-800">{label}</label>
      <span className="text-gray-800">:</span>
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
}

const AKSI_RIWAYAT: Record<string, string> = { SUBMITTED: 'Diajukan', APPROVED: 'Disetujui', REJECTED: 'Ditolak' };

export default function ViewDokubahPPIC() {
  const canUpdate = useCan('dokubah.update');
  const canApprove = useCan('dokubah.approve');
  const [updated, setUpdated] = React.useState<DokubahItem | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [actionError, setActionError] = React.useState('');
  const [rejecting, setRejecting] = React.useState(false);
  const [note, setNote] = React.useState('');
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { rows: list, onSearch: searchDokubah, pending: dokubahPending } = useDokubahSearch();
  const { data: fetched, loading, error } = useApiData(() => getDokubah(Number(id)), id, 'Gagal memuat Dokubah.');

  const dokubah = updated && updated.id === fetched?.id ? updated : fetched;

  const header = (
    <div className="flex items-center gap-3 mb-6">
      <Link href={dokubah_path} aria-label="Kembali ke daftar Dokubah" className="text-gray-800 hover:opacity-70 transition-opacity">
        <ArrowLeft className="w-5 h-5" strokeWidth={2.5} />
      </Link>
      <h1 className="text-xl font-extrabold text-black tracking-wide uppercase">VIEW DOKUBAH</h1>
    </div>
  );

  if (!dokubah) {
    return (
      <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
        {header}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 px-6 py-10 text-center text-gray-400 italic">
          {loading ? 'Memuat data...' : error || 'Dokubah tidak ditemukan.'}
        </div>
      </div>
    );
  }

  const totalHpp = dokubah.bahan.reduce((sum, b) => sum + b.realisasi * b.hargaSatuan, 0);
  const margin = dokubah.totalAnggaran - totalHpp;

  const run = async (call: () => Promise<DokubahItem>) => {
    setBusy(true);
    setActionError('');
    try {
      setUpdated(await call());
      setRejecting(false);
      setNote('');
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Gagal memproses Dokubah.');
    } finally {
      setBusy(false);
    }
  };

  const handleKirimTolak = () => {
    const alasan = note.trim();
    if (!alasan) {
      setActionError('Alasan penolakan wajib diisi.');
      return;
    }
    run(() => rejectDokubah(dokubah.id, alasan));
  };

  const riwayat = dokubah.riwayat ?? [];
  const lastReject = [...riwayat].reverse().find((r) => r.aksi === 'REJECTED');
  const canSubmit = canUpdate && (dokubah.status === 'Draft' || dokubah.status === 'Rejected');
  const canDecide = canApprove && dokubah.status === 'Pending';

  const handlePilihSpk = (value: string) => {
    router.replace(viewDokubahPath(value));
  };

  // Buka jendela berisi dokubah saja lalu panggil dialog print (pilih "Save as PDF")
  const handlePrintPdf = async () => {
    const bodyRows = dokubah.bahan.map((b, index) => `
      <tr>
        <td class="center">${index + 1}</td>
        <td>${escapeHtml(b.kodeBarang)}</td>
        <td>${escapeHtml(b.namaBahan)}</td>
        <td class="right">${formatAngka(b.kuota)} ${escapeHtml(b.satuan)}</td>
        <td class="right">${formatAngka(b.realisasi)} ${escapeHtml(b.satuan)}</td>
        <td class="right">${formatAngka(b.kuota - b.realisasi)} ${escapeHtml(b.satuan)}</td>
      </tr>`).join('');
    const html = `<!doctype html>
      <html>
        <head>
          <title>Dokubah ${escapeHtml(dokubah.noSpk)}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 24px; color: #111; }
            h1 { font-size: 18px; margin: 0 0 16px; }
            table { border-collapse: collapse; font-size: 12px; }
            .info { margin-bottom: 16px; }
            .info td { padding: 2px 12px 2px 0; }
            .data { width: 100%; }
            .data th, .data td { border: 1px solid #999; padding: 6px 8px; text-align: left; }
            .data th { background: #eee; }
            .data .center { text-align: center; }
            .data .right { text-align: right; }
          </style>
        </head>
        <body>
          <h1>Dokubah ${escapeHtml(dokubah.noSpk)}</h1>
          <table class="info">
            <tr><td>No. SPK / Proyek</td><td>: ${escapeHtml(dokubah.noSpk)}</td></tr>
            <tr><td>Nama Client</td><td>: ${escapeHtml(dokubah.client)}</td></tr>
            <tr><td>Status Dokubah</td><td>: ${escapeHtml(dokubah.status)}</td></tr>
            <tr><td>Tanggal Mulai</td><td>: ${escapeHtml(formatDate(dokubah.tanggalMulai))}</td></tr>
            <tr><td>Tanggal Selesai</td><td>: ${escapeHtml(formatDate(dokubah.tanggalSelesai))}</td></tr>
            <tr><td>Total Anggaran SPK</td><td>: ${formatRupiah(dokubah.totalAnggaran)}</td></tr>
            <tr><td>Total Biaya Aktual (HPP)</td><td>: ${formatRupiah(totalHpp)}</td></tr>
            <tr><td>Margin / Sisa Anggaran</td><td>: ${formatRupiah(margin)}</td></tr>
          </table>
          <table class="data">
            <thead>
              <tr><th class="center">No.</th><th>Kode Barang</th><th>Nama &amp; Spesifikasi Bahan</th><th>Kuota Alokasi (Dokubah)</th><th>Realisasi Pengambilan</th><th>Sisa Jatah Kuota</th></tr>
            </thead>
            <tbody>${bodyRows}</tbody>
          </table>
        </body>
      </html>`;
    try {
      await cetakHtml(html, 'dokubah');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mencetak PDF.');
    }
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
      {header}

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        {/* Info SPK */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-16 gap-y-3 max-w-4xl mb-8">
          <Field id="view-dokubah-spk" label="Pilih SPK / Proyek">
            <SearchableSelect
              value={String(dokubah.id)}
              onChange={handlePilihSpk}
              onSearch={searchDokubah}
              pending={dokubahPending}
              // Dokubah yang sedang dibuka tetap ada di pilihan walau di luar hasil pencarian
              options={[
                ...(list.some((item) => item.id === dokubah.id) ? [] : [{ value: String(dokubah.id), label: dokubah.noSpk }]),
                ...list.map((item) => ({ value: String(item.id), label: item.noSpk })),
              ]}
              placeholder="Pilih SPK / Proyek"
              aria-label="Pilih SPK / Proyek"
              className={`${fieldClass} bg-white`}
            />
          </Field>
          <div className="hidden lg:block" />

          <Field id="view-dokubah-client" label="Nama Client">
            <input id="view-dokubah-client" type="text" readOnly value={dokubah.client} className={readOnlyFieldClass} />
          </Field>
          <Field id="view-dokubah-mulai" label="Tanggal Mulai">
            <input id="view-dokubah-mulai" type="text" readOnly value={formatDate(dokubah.tanggalMulai)} className={readOnlyFieldClass} />
          </Field>

          <Field id="view-dokubah-status" label="Status Dokubah">
            <input id="view-dokubah-status" type="text" readOnly value={dokubah.status} className={readOnlyFieldClass} />
          </Field>
          <Field id="view-dokubah-selesai" label="Tanggal Selesai">
            <input id="view-dokubah-selesai" type="text" readOnly value={formatDate(dokubah.tanggalSelesai)} className={readOnlyFieldClass} />
          </Field>
        </div>

        {dokubah.status === 'Rejected' && lastReject?.catatan && (
          <p role="note" className="max-w-4xl mb-8 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            <span className="font-semibold">Alasan penolakan:</span> {lastReject.catatan}
          </p>
        )}


        {/* Ringkasan anggaran */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className={cardClass}>
            <h2 className="text-lg font-bold text-gray-900 mb-3">Total Anggaran SPK (Rp)</h2>
            <p className="text-base font-bold text-gray-900">{formatRupiah(dokubah.totalAnggaran)}</p>
          </div>
          <div className={cardClass}>
            <h2 className="text-lg font-bold text-gray-900 mb-3">Total Biaya Aktual (HPP)</h2>
            <p className="text-base font-bold text-gray-900">{formatRupiah(totalHpp)}</p>
          </div>
          <div className={cardClass}>
            <h2 className="text-lg font-bold text-gray-900 mb-3">Margin / Sisa Anggaran (Rp)</h2>
            <p className={`text-base font-bold ${margin < 0 ? 'text-red-600' : 'text-gray-900'}`}>{formatRupiah(margin)}</p>
          </div>
        </div>

        {canUpdate && dokubah.status !== 'Approved' && (
          <div className='flex justify-end mb-3 me-2'>
            <Link
              href={`${editMaterialPath(dokubah.id)}?from=dokubah`}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-primary/10 text-primary text-xs font-bold rounded-lg hover:bg-primary/20 transition-all duration-200 opacity-90 group-hover:opacity-100"
            >
              <Edit2 className="w-3.5 h-3.5"/>
                Edit Dokubah
            </Link>
          </div>
        )}

        {/* Tabel bahan */}
        <div className="overflow-x-auto">
          <DataTable
            columns={[
              { key: 'no', label: 'No.', width: '56px', align: 'center', render: (b) => dokubah.bahan.indexOf(b) + 1 },
              { key: 'kodeBarang', label: 'Kode Barang', className: 'font-semibold text-gray-900' },
              { key: 'namaBahan', label: 'Nama & Spesifikasi Bahan' },
              { key: 'kuota', label: 'Kuota Alokasi (Dokubah)', render: (b) => `${formatAngka(b.kuota)} ${b.satuan}` },
              { key: 'realisasi', label: 'Realisasi Pengambilan', render: (b) => `${formatAngka(b.realisasi)} ${b.satuan}` },
              { key: 'sisa', label: 'Sisa Jatah Kuota', render: (b) => {
                const sisa = b.kuota - b.realisasi;
                return <span className={sisa < 0 ? 'text-red-600 font-semibold' : undefined}>{formatAngka(sisa)} {b.satuan}</span>;
              } },
              ...(canUpdate && dokubah.status !== 'Approved' ? [{ key: 'action', label: 'Action', align: 'center' as const, render: (b: (typeof dokubah.bahan)[number]) => (
                <Button
                  type="button"
                  size="sm"
                  aria-label={`Hapus material ${b.kodeBarang}`}
                >
                  Hapus Material
                </Button>
              ) }] : []),
            ]}
            rows={dokubah.bahan}
            rowKey={(b) => b.kodeBarang}
            empty="Belum ada bahan pada Dokubah ini."
          />
        </div>

        {riwayat.length > 0 && (
          <div className="mt-8">
            <h2 className="text-base font-bold text-gray-900 mb-4">Riwayat Persetujuan</h2>
            <div className="overflow-x-auto max-w-4xl">
              <DataTable
                columns={[
                  { key: 'tanggal', label: 'Tanggal', render: (r) => formatDateTime(r.createdAt) },
                  { key: 'aksi', label: 'Aksi', align: 'center', render: (r) => <span className={`font-semibold ${r.aksi === 'REJECTED' ? 'text-red-600' : 'text-gray-900'}`}>{AKSI_RIWAYAT[r.aksi] ?? r.aksi}</span> },
                  { key: 'oleh', label: 'Oleh', render: (r) => r.actorName },
                  { key: 'catatan', label: 'Catatan', render: (r) => <span className={r.aksi === 'REJECTED' ? 'text-red-700 font-medium' : undefined}>{r.catatan ?? '-'}</span> },
                ]}
                rows={riwayat}
                rowKey={(r) => riwayat.indexOf(r)}
              />
            </div>
          </div>
        )}

        {(canSubmit || canDecide) && (
          <div className="mt-8 space-y-3">
            {actionError && <p role="alert" className="text-sm text-red-600">{actionError}</p>}
            {rejecting && canDecide && (
              <div className="max-w-xl">
                <label htmlFor="alasan-penolakan" className="block text-sm font-medium text-gray-800 mb-1">Alasan penolakan</label>
                <textarea
                  id="alasan-penolakan"
                  required
                  maxLength={500}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={3}
                  className={fieldClass}
                />
                <div className="flex gap-3 mt-2">
                  <Button type="button" variant="outline" disabled={busy} onClick={() => { setRejecting(false); setNote(''); setActionError(''); }} className="px-5">Batal</Button>
                  <Button type="button" variant="destructive" disabled={busy} onClick={handleKirimTolak} className="px-5">Kirim</Button>
                </div>
              </div>
            )}
            <div className="flex justify-end gap-3">
              {canSubmit && (
                <Button type="button" disabled={busy} onClick={() => {
                  if (dokubah.bahan.length === 0) {
                    setActionError('Tambahkan minimal satu bahan sebelum mengirim untuk approval.');
                    return;
                  }
                  run(() => submitDokubah(dokubah.id));
                }} className="px-5">Kirim untuk Approval</Button>
              )}
              {canDecide && !rejecting && (
                <>
                  <Button type="button" variant="destructive" disabled={busy} onClick={() => { setActionError(''); setRejecting(true); }} className="px-5">Tolak</Button>
                  <Button type="button" disabled={busy} onClick={() => run(() => approveDokubah(dokubah.id))} className="px-5 bg-green-600 hover:bg-green-700">Setuju</Button>
                </>
              )}
            </div>
          </div>
        )}

        <div className="flex gap-2 items-end m-2 print:hidden">
          <PrintPdfButton onClick={handlePrintPdf} disabled={loading || dokubah.bahan.length === 0} />
        </div>
      </div>
    </div>
  );
}
