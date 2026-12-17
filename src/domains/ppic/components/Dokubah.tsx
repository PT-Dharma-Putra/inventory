"use client";

import DatePicker from '@/shared/components/DatePicker';
import { PIN_TINT, pin, TABLE, TD, TD_EMPTY, TH, THEAD, TR } from '@/shared/components/table-styles';
import ScrollableTable, { STICKY_HEAD_CLASS } from '@/shared/components/ScrollableTable';
import SelectAllCheckbox from '@/shared/components/SelectAllCheckbox';
import { FilterToggle } from '@/domains/inventory/components/data-barang/DataBarangToolbar';
import { PrintPdfButton } from '@/shared/components/Tombol';
import { LABEL } from '@/shared/components/form-styles';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { escapeHtml } from '@/shared/lib/escape-html';
import React, { useState } from 'react';
import { useCan } from '@/domains/auth/user-context';
import Link from 'next/link';
import { Search, Plus, CircleCheck, CircleX, Clock, FilePen } from 'lucide-react';
import { buat_dokubah_path, editMaterialPath, type StatusDokubah, viewDokubahPath } from '@/domains/ppic/data/dokubah';
import { listDokubah, statusToApi } from '@/domains/ppic/api';
import Pagination from '@/shared/components/Pagination';
import RowActions from '@/shared/components/RowActions';
import ActionIcon from '@/shared/components/ActionIcon';
import { useApiData } from '@/shared/lib/use-api-data';
import { ExportExcellButton } from '@/shared/components/Tombol';
import { cetakHtml } from '@/shared/lib/print-html';
import { formatDate } from '@/shared/lib/format-date';
import SelectField from '@/shared/components/SelectField';
import PageTitle from '@/shared/components/PageTitle';

export const STATUS_OPTIONS: StatusDokubah[] = ['Draft', 'Pending', 'Approved', 'Rejected'];

export const getStatusBadge =(status: StatusDokubah) => {
  switch (status) {
    case 'Draft':
      return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-700 border border-gray-200"><FilePen className="w-3 h-3" /> Draft</span>;
    case 'Approved':
      return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700 border border-green-200"><CircleCheck className="w-3 h-3" /> Approved</span>;
    case 'Rejected':
      return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-red-100 text-red-700 border border-red-200"><CircleX className="w-3 h-3" /> Rejected</span>;
    default:
      return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-700 border border-amber-200"><Clock className="w-3 h-3" /> Pending</span>;
  }
};

const checkboxClass = 'w-4 h-4 accent-primary cursor-pointer disabled:cursor-not-allowed';
const orangeButtonClass = 'flex items-center justify-center gap-2 px-5 h-9 bg-primary text-white font-semibold rounded-lg hover:bg-primary/90 transition-all text-sm disabled:opacity-50 disabled:cursor-not-allowed';

export default function DokubahPPIC() {
  const canCreate = useCan('dokubah.create');
  const canUpdate = useCan('dokubah.update');
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilter, setShowFilter] = useState(false);
  const [filterStatus, setFilterStatus] = useState<StatusDokubah | ''>('');
  const [filterDari, setFilterDari] = useState('');
  const [filterSampai, setFilterSampai] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

  const isFilterActive = filterStatus !== '' || filterDari !== '' || filterSampai !== '';

  const filters = {
    search: searchQuery.trim() || undefined,
    status: filterStatus ? statusToApi(filterStatus) : undefined,
    startDate: filterDari || undefined,
    endDate: filterSampai || undefined,
  };
  const filterKey = JSON.stringify(filters);
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const page = pageState.key === filterKey ? pageState.page : 1;
  const setPage = (next: number) => setPageState({ key: filterKey, page: next });
  const { data: result, loading, error } = useApiData(
    () => listDokubah({ ...filters, page, pageSize: 20 }),
    `${filterKey}|${page}`,
    'Gagal memuat daftar Dokubah.',
  );
  const filteredData = result?.rows ?? [];
  const total = result?.total ?? 0;

  const checkedRows = filteredData.filter((item) => selectedIds.has(item.id));
  const allChecked = filteredData.length > 0 && checkedRows.length === filteredData.length;

  // Export & print pakai baris yang dicentang; kalau tidak ada yang dicentang, semua baris di halaman ini
  const rowsToExport = checkedRows.length > 0 ? checkedRows : filteredData;

  const resetFilter = () => {
    setFilterStatus('');
    setFilterDari('');
    setFilterSampai('');
  };

  const toggleAll = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      filteredData.forEach((item) => (allChecked ? next.delete(item.id) : next.add(item.id)));
      return next;
    });
  };

  const toggleOne = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleExportExcel = async () => {
    const XLSX = await import('xlsx');
    const rows = rowsToExport.map((item, index) => ({
      'No.': index + 1,
      'No. SPK / Proyek': item.noSpk,
      'Nama Client': item.client,
      'Tanggal Mulai': formatDate(item.tanggalMulai),
      'Tanggal Selesai': formatDate(item.tanggalSelesai),
      'Status': item.status,
    }));
    const sheet = XLSX.utils.json_to_sheet(rows);
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, 'Dokubah');
    XLSX.writeFile(book, 'Dokubah_PPIC.xlsx');
  };

  // Buka jendela berisi tabel saja lalu panggil dialog print (pilih "Save as PDF")
  const handlePrintPdf = async () => {
    const bodyRows = rowsToExport.map((item, index) => `
      <tr>
        <td class="center">${(page - 1) * 20 + index + 1}</td>
        <td>${escapeHtml(item.noSpk)}</td>
        <td>${escapeHtml(item.client)}</td>
        <td>${escapeHtml(formatDate(item.tanggalMulai))}</td>
        <td>${escapeHtml(formatDate(item.tanggalSelesai))}</td>
        <td>${escapeHtml(item.status)}</td>
      </tr>`).join('');
    const html = `<!doctype html>
      <html>
        <head>
          <title>Dokubah PPIC</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 24px; color: #111; }
            h1 { font-size: 18px; margin: 0 0 16px; }
            table { width: calc(100% - 2mm); border-collapse: collapse; font-size: 12px; }
            th, td { border: 1px solid #999; padding: 6px 8px; text-align: left; }
            th { background: #eee; }
            .center { text-align: center; }
          </style>
        </head>
        <body>
          <h1>Dokubah PPIC</h1>
          <table>
            <thead>
              <tr><th class="center">No.</th><th>No. SPK / Proyek</th><th>Nama Client</th><th>Tanggal Mulai</th><th>Tanggal Selesai</th><th>Status</th></tr>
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

  const WIDTHS = [44, 56, 200, 220, 130, 130, 130, 72];
  const at = (n: number, cls = '', head = false) => {
    const p = pin(WIDTHS, n, 3, 1, head);
    return { className: cn(cls, p.className), style: p.style };
  };
  const reveal = checkedRows.length === 0 && 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100';

  return (
    <div className="-m-4 md:-m-6 flex flex-col animate-in fade-in duration-500">
      <PageTitle title="Dokubah" description="Pengajuan dan pemantauan dokumen perubahan (Dokubah) per SPK / proyek." />

      <div className="px-6 py-3 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative max-w-md w-full">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search className="h-4 w-4 text-gray-400" />
          </div>
          <input
            type="text"
            value={searchQuery}
            maxLength={100}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="block w-full pl-10 pr-3 py-1.5 border border-gray-200 rounded-lg leading-5 bg-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary sm:text-sm transition-all h-9"
            placeholder="Cari No. SPK / Proyek atau nama client..."
          />
        </div>
        <div className="flex flex-wrap items-center gap-1 sm:justify-end print:hidden">
          {checkedRows.length > 0 && (
            <p className="text-xs text-gray-500 mr-2">
              {checkedRows.length} data dicentang, ekspor dan cetak hanya untuk data yang dicentang.
            </p>
          )}
          <ExportExcellButton iconOnly onClick={handleExportExcel} />
          <PrintPdfButton iconOnly onClick={handlePrintPdf} />
          <FilterToggle open={showFilter} count={[filterStatus, filterDari, filterSampai].filter(Boolean).length} onToggle={() => setShowFilter((v) => !v)} />
          {canCreate && (
            <Link href={buat_dokubah_path} className={orangeButtonClass}>
              <Plus className="w-4 h-4" />
              <span>Buat Dokubah</span>
            </Link>
          )}
        </div>
      </div>

      {showFilter && (
        <div className="flex flex-wrap items-end gap-4 px-6 py-3 border-b border-gray-100">
          <div>
            <label className={LABEL}>Status</label>
            <SelectField
              aria-label="Status"
              className="w-48"
              value={filterStatus}
              onValueChange={(v) => setFilterStatus(v as StatusDokubah | '')}
              options={[{ value: '', label: 'Semua Status' }, ...STATUS_OPTIONS.map((s) => ({ value: s, label: s }))]}
            />
          </div>

          <div>
            <label className={LABEL}>Tanggal Mulai</label>
            <div className="flex items-center gap-2">
              <DatePicker value={filterDari} onChange={setFilterDari} aria-label="Tanggal mulai dari" />
              <span className="text-xs text-gray-500">s/d</span>
              <DatePicker value={filterSampai} onChange={setFilterSampai} aria-label="Tanggal mulai sampai" />
            </div>
          </div>

          {isFilterActive && (
            <Button variant="link" size="xs" onClick={resetFilter} className="font-bold mb-2.5">
              Reset
            </Button>
          )}
        </div>
      )}

      <ScrollableTable ariaLabel="Tabel Dokubah" reserve={112}>
        <table className={`${TABLE} whitespace-nowrap`}>
          <thead className={`${STICKY_HEAD_CLASS} ${THEAD}`}>
            <tr>
              <th scope="col" {...at(0, cn(TH, 'text-center'), true)}>
                <SelectAllCheckbox
                  ariaLabel="Centang semua"
                  checked={allChecked}
                  indeterminate={checkedRows.length > 0}
                  disabled={filteredData.length === 0}
                  onChange={toggleAll}
                  className={checkboxClass}
                />
              </th>
              <th scope="col" {...at(1, TH, true)}>No</th>
              <th scope="col" {...at(2, TH, true)}>No. SPK / Proyek</th>
              <th scope="col" {...at(3, TH, true)}>Nama Client</th>
              <th scope="col" {...at(4, TH, true)}>Tanggal Mulai</th>
              <th scope="col" {...at(5, TH, true)}>Tanggal Selesai</th>
              <th scope="col" {...at(6, TH, true)}>Status</th>
              <th scope="col" {...at(7, cn(TH, 'text-center'), true)}>Aksi</th>
            </tr>
          </thead>
          <tbody className="text-gray-600">
            {filteredData.map((item, index) => (
              <tr
                key={item.id}
                className={cn(TR, 'group transition-colors', selectedIds.has(item.id) && PIN_TINT)}
              >
                <td {...at(0, cn(TD, 'text-center'))}>
                  <input
                    type="checkbox"
                    checked={selectedIds.has(item.id)}
                    onChange={() => toggleOne(item.id)}
                    aria-label={`Centang ${item.noSpk}`}
                    className={cn(checkboxClass, reveal)}
                  />
                </td>
                <td {...at(1, cn(TD, 'text-gray-500'))}>{(page - 1) * 20 + index + 1}</td>
                <td {...at(2, cn(TD, 'font-semibold text-gray-900 truncate'))}>{item.noSpk}</td>
                <td {...at(3, cn(TD, 'truncate'))}>{item.client}</td>
                <td {...at(4, TD)}>{formatDate(item.tanggalMulai)}</td>
                <td {...at(5, TD)}>{formatDate(item.tanggalSelesai)}</td>
                <td {...at(6, TD)}>{getStatusBadge(item.status)}</td>
                <td {...at(7, cn(TD, 'text-center'))}>
                  <RowActions label={`Aksi dokumen ${item.id}`} items={[
                    { key: 'edit', label: 'Edit', href: `${editMaterialPath(item.id)}?from=dokubah`, icon: <ActionIcon action="edit" />, hidden: item.status === 'Approved' || !canUpdate },
                    { key: 'view', label: 'View', href: viewDokubahPath(item.id), icon: <ActionIcon action="detail" /> },
                  ]} />
                </td>
              </tr>
            ))}
            {filteredData.length === 0 && (
              <tr>
                <td colSpan={8} className={TD_EMPTY}>
                  {loading ? 'Memuat data...' : error || 'Data tidak ditemukan.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </ScrollableTable>
      <Pagination page={page} pageSize={20} total={total} onPageChange={setPage} />
    </div>
  );
}
