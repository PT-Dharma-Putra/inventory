"use client";

import DataTable from '@/shared/components/DataTable';
import { useUrlFilter } from '@/shared/hooks/useUrlFilter';
import { usePageSize } from '@/shared/lib/use-page-size';
import { Button } from '@/components/ui/button';
import React, { useState } from 'react';
import { useCan, useAuthUser } from '@/domains/auth/user-context';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { getApprovalDetail, listApprovals } from '@/domains/ppic/api';
import { toDateRange } from '@/domains/inventory/date';
import type { ApprovalRequest, ApprovalStatus, PurchaseRequestItem } from '@/domains/ppic/types';
import { isPemohonPpic, PPIC_STEP, PURCHASING_STEP, permintaan_pembelian_path, statusTampilanPermintaan, toPermintaan } from '@/domains/ppic/data/pembelian';
import { useApiData } from '@/shared/lib/use-api-data';
import DetailSheet from '@/shared/components/DetailSheet';
import { useDetailParam } from "@/shared/hooks/useDetailParam";
import DateFilter from '@/shared/components/DateFilter';
import StatusBadge, { type BadgeTone } from '@/shared/components/StatusBadge';
import Pagination from '@/shared/components/Pagination';
import { useSort } from '@/shared/components/SortableTh';
import ActionMenu from '@/shared/components/ActionMenu';
import ActionIcon from '@/shared/components/ActionIcon';
import AksiPersetujuanPembelian from './AksiPersetujuanPembelian';
import ListRingkas from '@/shared/components/ListRingkas';
import BatalkanPermintaan from './BatalkanPermintaan';
import { cetakFormPermintaanPembelian } from '@/domains/ppic/print-permintaan-pembelian';
import { gudang_permintaan_pembelian_path } from '@/domains/inventory/permintaan-pembelian';
import { usePoPermintaan } from '@/domains/purchasing/use-po-permintaan';
import { formatDate } from '@/shared/lib/format-date';
import ListToolbar from '@/shared/components/ListToolbar';
import { toast } from 'sonner';
import { ExportExcellButton } from '@/shared/components/Tombol';
import { exportToExcel } from '@/shared/lib/export-excel';
import { fetchAllPages } from '@/shared/lib/fetch-all';
import PageTitle from '@/shared/components/PageTitle';
import SelectField from '@/shared/components/SelectField';

const STATUS_LABEL: Record<ApprovalStatus, { label: string; tone: BadgeTone }> = {
  pending: { label: 'Menunggu', tone: 'amber' },
  approved: { label: 'Disetujui', tone: 'green' },
  rejected: { label: 'Ditolak', tone: 'red' },
  revision_requested: { label: 'Perlu Revisi', tone: 'amber' },
  cancelled: { label: 'Dibatalkan', tone: 'gray' },
};

const purchaseLabel = (request: ApprovalRequest) => request.purchaseStatus === 'PURCHASED' ? 'Sudah dibeli' : request.purchaseStatus === 'PARTIALLY_PURCHASED' ? 'Sebagian dibeli' : request.purchaseStatus === 'NOT_PURCHASED' ? 'Belum dibeli' : 'Status belum tersedia';

// Satu status untuk kolom Status Permintaan: progres pembelian dipakai setelah disetujui.
const statusPermintaan = (request: ApprovalRequest): { label: string; tone: BadgeTone } => {
  const status = statusTampilanPermintaan(request.status, request.payload?.bagian);
  if (status === 'approved' || (status === 'pending' && request.currentStepOrder === PURCHASING_STEP)) {
    if (request.purchaseStatus === 'PURCHASED') return { label: 'Sudah dibeli', tone: 'green' };
    if (request.purchaseStatus === 'PARTIALLY_PURCHASED') return { label: 'Sebagian dibeli', tone: 'amber' };
    return STATUS_LABEL.approved;
  }
  if (status === 'pending') return { label: 'Diajukan', tone: STATUS_LABEL.pending.tone };
  return STATUS_LABEL[status];
};

const projectNames = (req: ApprovalRequest) => [...new Set((req.payload?.items ?? []).map((item) => item.proyek?.trim()).filter((name): name is string => !!name && name !== '-'))];

const renderBarang = (req: ApprovalRequest, barang: NonNullable<NonNullable<ApprovalRequest['payload']>['items']>[number]) => (
  <>
    {`${barang.namaBarang || '-'} — ${barang.qty ?? '-'} ${barang.satuan || '-'}`}
    {projectNames(req).length > 1 && <p className="text-xs text-gray-500">Proyek / Client: {barang.proyek?.trim() || '-'}</p>}
    {barang.noSpk && <p className="text-xs text-gray-500">No. SPK: {barang.noSpk}</p>}
    {barang.keterangan && <p className="text-xs text-gray-500">{barang.keterangan}</p>}
  </>
);

// `basePath` keeps the Tambah link inside the division that shows this list (Gudang reuses it).
export default function DaftarPermintaanPembelianPPIC() {
  return <DaftarPermintaanPembelian reviewMode />;
}

export function DaftarPermintaanPembelian({ basePath = permintaan_pembelian_path, reviewMode = false }: { basePath?: string; reviewMode?: boolean }) {
  const pageSize = usePageSize();
  const user = useAuthUser();
  const canCreate = useCan('purchase-request.create');
  const canView = useCan('approval.view');
  const canApprove = useCan('purchase-request.approve');
  const [printingId, setPrintingId] = useState<number | null>(null);
  const [printError, setPrintError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterDay, setFilterDay] = useState("");
  const [filterMonth, setFilterMonth] = useState("");
  const [filterYear, setFilterYear] = useState("");
  // ?status=<ApprovalStatus> dari kartu dashboard.
  const [statusFilter, setStatusFilter] = useUrlFilter<ApprovalStatus>('status', Object.keys(STATUS_LABEL));

  // Permintaan yang detailnya terbuka di panel kanan (diambil dari baris daftar, tanpa panggilan API baru).
  const { detailNo: detailId, show: setDetailId } = useDetailParam();

  const dateRange = toDateRange(filterDay, filterMonth, filterYear);
  const { sort, toggle, params: sortParams } = useSort();

  const filterKey = JSON.stringify([searchQuery, dateRange, statusFilter, sortParams]);
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const page = pageState.key === filterKey ? pageState.page : 1;
  const setPage = (next: number) => setPageState({ key: filterKey, page: next });
  const { data: result, loading, error, reload } = useApiData(
    () => listApprovals({ page, pageSize, type: 'purchase-request', search: searchQuery.trim() || undefined, status: statusFilter || undefined, ...sortParams, ...dateRange }),
    `${filterKey}|${page}`,
    'Gagal memuat permintaan pembelian.',
  );
  const rows = result?.rows ?? [];
  const total = result?.total ?? 0;

  const filteredData = rows;

  // Ekspor mengambil semua baris yang lolos filter, bukan hanya halaman ini.
  const handleExport = async () => {
    setExporting(true);
    try {
      toast.info(`Menyiapkan ${total.toLocaleString('id-ID')} baris…`);
      const all = await fetchAllPages((p, size) => listApprovals({ page: p, pageSize: size, type: 'purchase-request', search: searchQuery.trim() || undefined, status: statusFilter || undefined, ...sortParams, ...dateRange }));
      await exportToExcel({
        filename: 'Permintaan_Pembelian.xlsx',
        sheetName: 'Permintaan Pembelian',
        headers: ['Tanggal', 'Bagian', 'Nama Pengaju', 'Proyek / Client', 'Rincian', 'Status'],
        rows: all.map((r) => [
          formatDate(r.payload?.tanggalPengajuan ?? r.createdAt),
          r.payload?.bagian?.trim() || '-',
          r.payload?.namaPemohon?.trim() || '-',
          projectNames(r).join(', ') || '-',
          (r.payload?.items ?? []).map((b) => `${b.namaBarang || '-'} (${b.qty ?? '-'} ${b.satuan || ''})`.trim()).join('; '),
          statusPermintaan(r).label,
        ]),
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengekspor permintaan pembelian.');
    } finally {
      setExporting(false);
    }
  };
  const detailIndex = detailId === null ? -1 : rows.findIndex((r) => r.id === detailId);
  const detail = detailIndex >= 0 ? rows[detailIndex] : null;
  const isGudang = basePath === gudang_permintaan_pembelian_path;
  const canViewPo = useCan('purchase-order.view');
  const { pos, loading: poLoading, error: poError, reload: reloadPo } = usePoPermintaan(detail?.id ?? 0, isGudang && !!detail?.payload && canViewPo);
  const qtyBeli = new Map<number, number>();
  for (const po of pos) {
    for (const line of po.barang) {
      if (line.lineIndex != null) qtyBeli.set(line.lineIndex, (qtyBeli.get(line.lineIndex) ?? 0) + line.jumlah);
    }
  }
  // Setelah keputusan, pindah ke permintaan berikutnya yang masih menunggu PPIC; tutup bila tidak ada.
  const needsDecision = (r: ApprovalRequest) => r.status === 'pending' && r.currentStepOrder === PPIC_STEP && !isPemohonPpic(r.payload?.bagian);
  const afterDecision = () => {
    const next = rows.slice(detailIndex + 1).find((r) => needsDecision(r)) ?? rows.slice(0, Math.max(detailIndex, 0)).find((r) => needsDecision(r));
    setDetailId(next?.id ?? null);
    reload();
  };
  const canEditRequest = (item: ApprovalRequest) => !reviewMode && canCreate && ['pending', 'revision_requested'].includes(item.status) && (!user || user.isSuperadmin || user.id === item.requestedBy);

  const handleCetak = async (request: ApprovalRequest) => {
    if (!request.payload || printingId !== null) return;
    setPrintingId(request.id);
    setPrintError('');
    const payload = request.payload;
    try {
      // Daftar hanya memuat ringkasan, jadi riwayat approval diambil dulu untuk penyetuju di tanda tangan.
      // Penyetuju = approval langkah terakhir (Purchasing) pada siklus berjalan; selain disetujui tidak ada penyetuju.
      const { actions } = await getApprovalDetail(request.id);
      const persetujuan = request.status === 'approved'
        ? actions.filter((action) => action.action === 'approved' && action.stepOrder === PURCHASING_STEP && action.cycle === request.cycle).at(-1)
        : undefined;
      await cetakFormPermintaanPembelian({
        bagian: payload.bagian ?? '',
        namaPemohon: payload.namaPemohon ?? '',
        jabatan: payload.jabatan ?? '',
        tanggalPengajuan: payload.tanggalPengajuan ?? request.createdAt.slice(0, 10),
        periode: payload.periode ?? '',
      }, (payload.items ?? []).map((item) => ({ ...item, qty: String(item.qty), dikirimTanggal: item.deadlineTanggal })),
      persetujuan ? { nama: persetujuan.actor?.name || persetujuan.actorName || null, jabatan: persetujuan.actor?.position || null } : null);
    } catch (err) {
      setPrintError(err instanceof Error ? err.message : 'Gagal mencetak permintaan pembelian.');
    } finally {
      setPrintingId(null);
    }
  };

  const infoPermintaan = (d: ApprovalRequest): [string, string][] => [
    ['Bagian', d.payload?.bagian ?? d.requester?.department ?? '-'],
    ['Nama', d.payload?.namaPemohon ?? d.requester?.name ?? '-'],
    ['Jabatan', d.payload?.jabatan ?? d.requester?.position ?? '-'],
    ['Tanggal Pengajuan', formatDate(d.payload?.tanggalPengajuan ?? d.createdAt)],
    ['Status', STATUS_LABEL[d.status === 'pending' && d.currentStepOrder === PURCHASING_STEP ? 'approved' : statusTampilanPermintaan(d.status, d.payload?.bagian ?? d.requester?.department ?? undefined)].label],
    ['Periode', d.payload?.periode || '-'],
    ['Status Pembelian', purchaseLabel(d)],
  ];

  return (
    <div className="list-card animate-in fade-in duration-500">
      <PageTitle
        title="Daftar permintaan pembelian"
        description={reviewMode ? 'Kelola dan tinjau permintaan pembelian sebelum diteruskan ke Purchasing.' : 'Kelola pengajuan permintaan pembelian barang.'}
        actions={canCreate ? (
          <Link href={`${basePath}/tambah`}>
            <Button className="gap-2 px-5 shrink-0">
              <Plus className="w-4 h-4" />
              <span>Ajukan Permintaan Pembelian</span>
            </Button>
          </Link>
        ) : undefined}
      />

      <ListToolbar
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        placeholder="Cari rincian permintaan..."
        actions={<ExportExcellButton onClick={() => void handleExport()} disabled={exporting || loading || rows.length === 0} />}
      >
          <DateFilter
            className="flex flex-wrap items-center gap-2"
            day={filterDay} month={filterMonth} year={filterYear}
            onDayChange={setFilterDay} onMonthChange={setFilterMonth} onYearChange={setFilterYear}
            onReset={() => { setFilterDay(''); setFilterMonth(''); setFilterYear(''); }}
          />
          <SelectField
            aria-label="Status"
            className="w-44 h-9"
            value={statusFilter}
            onValueChange={(v) => setStatusFilter(v as ApprovalStatus | '')}
            options={[{ value: '', label: 'Semua status' }, ...(Object.keys(STATUS_LABEL) as ApprovalStatus[]).map((k) => ({ value: k, label: STATUS_LABEL[k].label }))]}
          />
      </ListToolbar>

      {printError && <p role="alert" className="px-4 pt-4 text-sm text-red-600">{printError}</p>}

      <div className="overflow-x-auto">
        <DataTable
          className="min-w-250"
          pinLeft={1}
          pinRight={1}
          sort={sort}
          onSort={toggle}
          onRowClick={(item) => setDetailId(item.id)}
          rowClassName={(item) => item.id === detailId ? 'bg-primary-tint [--pin-bg:var(--primary-tint)] shadow-[inset_3px_0_0_var(--primary)]' : undefined}
          columns={[
            { key: 'tanggal', label: 'Tanggal', sortKey: 'date', width: '120px', className: 'whitespace-nowrap font-medium text-gray-800', render: (item) => formatDate(item.payload?.tanggalPengajuan ?? item.createdAt) },
            { key: 'bagian', label: 'Bagian / Sub Bagian', width: '160px', className: 'whitespace-normal wrap-break-word', render: (item) => item.payload?.bagian?.trim() || '-' },
            { key: 'pemohon', label: 'Nama Pengaju', width: '150px', className: 'whitespace-normal wrap-break-word', render: (item) => item.payload?.namaPemohon?.trim() || '-' },
            { key: 'proyek', label: 'Proyek / Client', width: '180px', className: 'whitespace-normal wrap-break-word', render: (item) => projectNames(item).length ? <ul className="space-y-1">{projectNames(item).map((name) => <li key={name}>{name}</li>)}</ul> : '-' },
            { key: 'rincian', label: 'Rincian Permintaan', width: '300px', className: 'whitespace-normal wrap-break-word', render: (item) => (
              <div data-row-click-ignore>
                <p className="mb-2 text-xs text-gray-500">{item.payload?.items?.length ?? 0} barang</p>
                <ListRingkas items={(item.payload?.items ?? []).map((barang) => renderBarang(item, barang))} />
              </div>
            ) },
            { key: 'status', label: 'Status Permintaan', sortKey: 'status', width: '150px', render: (item) => <StatusBadge tone={statusPermintaan(item).tone}>{statusPermintaan(item).label}</StatusBadge> },
            { key: 'aksi', label: 'Aksi', width: '72px', align: 'center', render: (item) => (
              <div className="flex justify-center">
                <BatalkanPermintaan id={item.id} onDone={reload} renderTrigger={(openCancel) => (
                  <ActionMenu label={`Aksi permintaan ${item.id}`} iconOnly showItemLabels items={[
                    { key: 'edit', label: 'Edit', href: `${basePath}/${item.id}/edit`, icon: <ActionIcon action="edit" />, hidden: !canEditRequest(item) },
                    { key: 'cancel', label: 'Batalkan', onClick: openCancel, icon: <ActionIcon action="cancel" />, danger: true, hidden: !canEditRequest(item) },
                    { key: 'detail', label: reviewMode ? 'Tinjau Permintaan' : 'Detail', ...(reviewMode ? { href: `${permintaan_pembelian_path}/${item.id}` } : { onClick: () => setDetailId(item.id) }), icon: <ActionIcon action="detail" /> },
                    { key: 'print', label: printingId === item.id ? 'Mencetak...' : 'Cetak', onClick: () => { void handleCetak(item); }, icon: <ActionIcon action="print" />, disabled: !item.payload || printingId !== null, hidden: basePath !== permintaan_pembelian_path || !(canCreate || canView || canApprove) },
                  ]} />
                )} />
              </div>
            ) },
          ]}
          rows={loading || error ? [] : filteredData}
          rowKey={(item) => item.id}
          loading={loading}
          empty={error ? <span className="text-red-500">{error}</span> : 'Data tidak ditemukan untuk filter tersebut.'}
        />
      </div>

      <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />

      {detail && detail.payload && (
        <DetailSheet
          open
          onOpenChange={(open) => { if (!open) setDetailId(null); }}
          title="Permintaan Pembelian"
          subtitle={`${detail.payload.bagian ?? detail.requester?.department ?? '-'} · ${formatDate(detail.payload.tanggalPengajuan ?? detail.createdAt)}`}
          position={{ index: detailIndex, total: rows.length }}
          onPrev={detailIndex > 0 ? () => setDetailId(rows[detailIndex - 1].id) : undefined}
          onNext={detailIndex < rows.length - 1 ? () => setDetailId(rows[detailIndex + 1].id) : undefined}
          width="w-full data-[side=right]:sm:max-w-[820px]"
          footer={reviewMode ? <AksiPersetujuanPembelian permintaan={toPermintaan(detail)} reload={afterDecision} tahap="ppic" /> : undefined}
        >
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 mb-6">
            {infoPermintaan(detail).map(([k, v]) => (
              <div key={k} className="flex flex-col">
                <dt className="text-gray-500">{k}</dt>
                <dd className="font-semibold text-gray-900 break-words">{v}</dd>
              </div>
            ))}
            {detail.payload.notes && (
              <div className="flex flex-col sm:col-span-2">
                <dt className="text-gray-500">Catatan</dt>
                <dd className="font-semibold text-gray-900 whitespace-pre-wrap break-words">{detail.payload.notes}</dd>
              </div>
            )}
          </dl>
          {isGudang && poError && <p role="alert" className="mb-3 text-sm text-red-600">{poError} <button type="button" onClick={reloadPo} className="font-semibold underline">Coba lagi muat Qty Beli</button></p>}
          {isGudang && !canViewPo && <p className="mb-3 text-sm text-gray-500">Qty Beli tidak tersedia karena akun tidak memiliki izin melihat PO.</p>}
          <div className="overflow-x-auto border border-gray-200 rounded-lg">
            <DataTable
              columns={[
                { key: 'tanggal', label: 'Tanggal', render: (it) => it.tanggal ? formatDate(it.tanggal) : '-' },
                { key: 'supplier', label: 'Supplier', render: (it) => it.supplier || '-' },
                { key: 'namaBarang', label: 'Nama Barang', className: 'font-medium text-gray-800' },
                { key: 'qty', label: 'QTY', align: 'center' },
                ...(isGudang ? [{ key: 'qtyBeli', label: 'Qty Beli', align: 'center' as const, render: (it: PurchaseRequestItem) => !canViewPo || poError ? 'Tidak tersedia' : poLoading ? 'Memuat...' : qtyBeli.get((detail.payload?.items ?? []).indexOf(it)) ?? '-' }] : []),
                { key: 'satuan', label: 'Satuan', align: 'center' },
                { key: 'proyek', label: 'Proyek' },
                { key: 'noSpk', label: 'No SPK', render: (it) => it.noSpk || '-' },
                { key: 'keterangan', label: 'Keterangan', render: (it) => it.keterangan || '-' },
                { key: 'deadline', label: 'Tanggal Kirim', render: (it) => it.deadlineTanggal ? formatDate(it.deadlineTanggal) : '-' },
              ]}
              rows={detail.payload.items ?? []}
              rowKey={(it) => (detail.payload?.items ?? []).indexOf(it)}
              empty="Belum ada barang."
            />
          </div>
        </DetailSheet>
      )}
    </div>
  );
}
