"use client";

import { INPUT, LABEL } from '@/shared/components/form-styles';
import { DetailCard } from '@/shared/components/DetailFields';
import DatePicker from '@/shared/components/DatePicker';
import React, { useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import { AlertCircle, CalendarDays, Printer, Filter } from 'lucide-react';
import { getStockCard } from '@/domains/inventory/api';
import { buildKartu } from '@/domains/inventory/components/KartuStok';
import { exportKartuExcel, printKartuPdf } from '@/domains/inventory/export/stok';
import { todayIso } from '@/domains/inventory/date';
import { roundQty } from '@/shared/lib/input';
import { useApiData } from '@/shared/lib/use-api-data';
import { ExportExcellButton } from '@/shared/components/Tombol';
import { formatDate } from '@/shared/lib/format-date';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { TABLE, TD, TD_EMPTY, TH, THEAD, TR } from '@/shared/components/table-styles';
import PageTitle from '@/shared/components/PageTitle';

const fmt = (n: number) => n.toLocaleString('id-ID');

export default function KartuStokDetail() {
    const params = useParams<{ id: string }>();
    const itemId = Number(params.id);
    const { data, loading, error, reload } = useApiData(() => getStockCard(itemId), `kartu-stok-${itemId}`, 'Gagal memuat kartu stok.');

    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [project, setProject] = useState('');
    const [usage, setUsage] = useState('');
    const [showFilter, setShowFilter] = useState(false);
    const [showPeriod, setShowPeriod] = useState(false);
    const [printError, setPrintError] = useState('');
    const projectQuery = project.trim().toLowerCase();
    const usageQuery = usage.trim().toLowerCase();
    const hasTextFilters = !!projectQuery || !!usageQuery;
    const activeFilters = [projectQuery, usageQuery].filter(Boolean).length;
    const activeDateFilters = [startDate, endDate].filter(Boolean).length;
    const rentangTerbalik = !!startDate && !!endDate && startDate > endDate;

    const periodData = useMemo(() => {
        if (!data) return null;
        if (rentangTerbalik) return data;
        const sebelum = startDate ? data.entries.filter((e) => e.date < startDate) : [];
        const opening = data.openingBalance + sebelum.reduce((s, e) => s + e.qtyIn - e.qtyOut, 0);
        return {
            ...data,
            openingBalance: opening,
            entries: data.entries.filter((e) => (!startDate || e.date >= startDate) && (!endDate || e.date <= endDate)),
        };
    }, [data, startDate, endDate, rentangTerbalik]);
    const kartu = periodData ? buildKartu(periodData) : null;
    const matchingRows = kartu?.rows.filter((row) =>
        (!projectQuery || (row.project ?? '').toLowerCase().includes(projectQuery)) &&
        (!usageQuery || (row.client || '-').toLowerCase().includes(usageQuery)),
    ) ?? [];
    const filteredKartu = kartu ? {
        ...kartu,
        rows: matchingRows,
        totalIn: roundQty(matchingRows.reduce((sum, row) => sum + row.qtyIn, 0)),
        totalOut: roundQty(matchingRows.reduce((sum, row) => sum + row.qtyOut, 0)),
    } : null;
    const exportData = periodData ? { ...periodData, entries: matchingRows } : null;
    const exportDisabled = loading || !!error || !exportData || !filteredKartu;
    const sampaiSekarang = rentangTerbalik || !endDate || endDate >= todayIso();
    const tidakSinkron = data && kartu && sampaiSekarang ? Math.abs(kartu.saldoAkhir - data.item.stock) >= 1e-9 : false;

    const handlePrint = () => {
        if (!exportData || !filteredKartu) return;
        setPrintError('');
        printKartuPdf(exportData, filteredKartu).catch((err) =>
            setPrintError(err instanceof Error ? err.message : 'Gagal mencetak PDF.'),
        );
    };

    return (
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
            <PageTitle title={`Kartu stok${data ? ` · ${data.item.name}` : ''}`} back={{ href: '/dashboard/gudang/laporan/kartu-stok', label: 'Kembali ke daftar' }} />
            {data && <DetailCard items={[['Kode', data.item.code], ['Satuan', data.item.unit], ['Stok saat ini', fmt(data.item.stock)]]} />}

            <div className="list-card">
                <div className="px-4 py-3 border-b border-gray-100 flex flex-wrap items-center justify-end gap-4">
                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            type="button"
                            onClick={() => setShowFilter((v) => !v)}
                            aria-expanded={showFilter}
                            aria-controls="kartu-stok-detail-filters"
                            variant="outline"
                            className={showFilter || activeFilters > 0 ? 'border-primary/30 bg-primary-tint text-primary hover:bg-primary-tint' : ''}
                        >
                            <Filter className="w-4 h-4" />
                            <span>Filter{activeFilters > 0 ? ` (${activeFilters})` : ''}</span>
                        </Button>
                        <Button
                            type="button"
                            onClick={() => setShowPeriod((value) => !value)}
                            aria-expanded={showPeriod}
                            aria-controls="kartu-stok-detail-period"
                            variant="outline"
                            className={showPeriod || activeDateFilters > 0 ? 'border-primary/30 bg-primary-tint text-primary hover:bg-primary-tint' : ''}
                        >
                            <CalendarDays className="w-4 h-4" />
                            <span>Filter Tanggal</span>
                        </Button>
                        <ExportExcellButton iconOnly onClick={() => exportData && filteredKartu && exportKartuExcel(exportData, filteredKartu)} disabled={exportDisabled} />
                        <Button type="button" onClick={handlePrint} disabled={exportDisabled} variant="outline" className="flex items-center gap-2">
                            <Printer className="w-4 h-4" />
                            <span className="hidden sm:inline">Cetak PDF</span>
                        </Button>
                        <Button type="button" onClick={reload} variant="outline">
                            Muat ulang
                        </Button>
                    </div>
                </div>

                {printError && <p role="alert" className="px-4 py-2 text-sm text-red-600 border-b border-gray-100">{printError}</p>}

                {showFilter && (
                    <div id="kartu-stok-detail-filters" role="group" aria-label="Filter mutasi kartu stok" className="flex flex-wrap items-end gap-3 px-4 py-3 border-b border-gray-100 bg-white">
                        <div className="w-full sm:w-60">
                            <label htmlFor="ks-proyek" className={LABEL}>Nama Proyek/Item</label>
                            <input id="ks-proyek" type="text" value={project} maxLength={191} onChange={(e) => setProject(e.target.value)} placeholder="Cari nama proyek/item..."
                                className={INPUT} />
                        </div>
                        <div className="w-full sm:w-60">
                            <label htmlFor="ks-penggunaan" className={LABEL}>Penggunaan</label>
                            <input id="ks-penggunaan" type="text" value={usage} maxLength={191} onChange={(e) => setUsage(e.target.value)} placeholder="Cari nama perusahaan/klien..."
                                className={INPUT} />
                        </div>
                        {activeFilters > 0 && (
                            <Button type="button" onClick={() => { setProject(''); setUsage(''); }} variant="link" size="sm" className="pb-2.5">
                                Reset filter
                            </Button>
                        )}
                    </div>
                )}

                {showPeriod && (
                    <div id="kartu-stok-detail-period" role="group" aria-label="Filter tanggal kartu stok" className="flex flex-wrap items-end gap-3 px-4 py-3 border-b border-gray-100 bg-white">
                        <div>
                            <label htmlFor="ks-mulai" className={LABEL}>Dari tanggal</label>
                            <DatePicker id="ks-mulai" value={startDate} onChange={setStartDate} />
                        </div>
                        <span className="pb-2.5 text-xs text-gray-500 font-medium">s/d</span>
                        <div>
                            <label htmlFor="ks-akhir" className={LABEL}>Sampai tanggal</label>
                            <DatePicker id="ks-akhir" value={endDate} onChange={setEndDate} />
                        </div>
                        {activeDateFilters > 0 ? (
                            <Button type="button" onClick={() => { setStartDate(''); setEndDate(''); }} variant="link" size="sm" className="pb-2.5">
                                Reset tanggal
                            </Button>
                        ) : (
                            <span className="pb-2.5 text-xs text-gray-500">Semua tanggal</span>
                        )}
                    </div>
                )}

                {hasTextFilters && (
                    <p className="px-4 pt-3 text-xs text-gray-500">Total masuk/keluar mengikuti hasil filter. Saldo mengikuti seluruh mutasi pada periode ini.</p>
                )}

                {rentangTerbalik && (
                    <p role="alert" className="mx-4 mt-5 p-3 bg-red-50 text-red-600 text-sm rounded-lg">
                        Tanggal mulai tidak boleh setelah tanggal akhir. Filter tanggal diabaikan sampai diperbaiki.
                    </p>
                )}

                {tidakSinkron && kartu && data && (
                    <div className="mx-4 mt-5 flex items-start gap-2 p-3 bg-amber-50 text-amber-800 text-sm rounded-lg">
                        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                        <span>
                            Saldo akhir kartu ({fmt(kartu.saldoAkhir)}) berbeda dari stok barang ({fmt(data.item.stock)}). Ada perubahan stok yang belum tercatat sebagai mutasi.
                        </span>
                    </div>
                )}

                <div className="overflow-x-auto">
                    <table className={cn(TABLE, 'whitespace-nowrap')}>
                        <thead className={THEAD}>
                            <tr>
                                <th rowSpan={2} scope="col" className={cn(TH, 'w-16 align-middle')}>No</th>
                                <th rowSpan={2} scope="col" className={cn(TH, 'align-middle')}>Tanggal</th>
                                <th colSpan={2} scope="colgroup" className={cn(TH, 'text-center border-b border-gray-200')}>Informasi Mutasi</th>
                                <th rowSpan={2} scope="col" className={cn(TH, 'text-right align-middle')}>Masuk</th>
                                <th rowSpan={2} scope="col" className={cn(TH, 'text-right align-middle')}>Keluar</th>
                                <th rowSpan={2} scope="col" className={cn(TH, 'text-right align-middle')}>Saldo</th>
                                <th rowSpan={2} scope="col" className={cn(TH, 'align-middle')}>Keterangan</th>
                            </tr>
                            <tr>
                                <th scope="col" className={TH}>Nama Proyek/Item</th>
                                <th scope="col" className={TH}>Penggunaan</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading && <tr><td colSpan={8} className={TD_EMPTY}>Memuat data...</td></tr>}
                            {!loading && error && <tr><td colSpan={8} className="px-6 py-10 text-center text-red-500">{error}</td></tr>}
                            {!loading && !error && periodData && filteredKartu && (
                                <>
                                    <tr className="bg-gray-50/60">
                                        <td colSpan={4} className={cn(TD, 'font-semibold text-gray-700')}>Saldo awal</td>
                                        <td className={TD} />
                                        <td className={TD} />
                                        <td className={cn(TD, 'text-right text-gray-800')}>{fmt(periodData.openingBalance)}</td>
                                        <td className={TD} />
                                    </tr>

                                    {filteredKartu.rows.map((r, i) => (
                                        <tr key={r.id} className={TR}>
                                            <td className={cn(TD, 'text-gray-500')}>{i + 1}</td>
                                            <td className={cn(TD, 'text-gray-600')}>{formatDate(r.date)}</td>
                                            <td className={TD}>
                                                <div className="flex flex-col">
                                                    <span className="font-medium text-gray-800">{r.project ?? '-'}</span>
                                                    {(r.spk) && (
                                                        <span className="text-xs text-gray-500">{[r.spk && `${r.spk}`]}</span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className={cn(TD, 'text-gray-600')}>{r.client || '-'}</td>
                                            <td className={cn(TD, 'text-right font-semibold text-green-600')}>{r.qtyIn ? fmt(r.qtyIn) : ''}</td>
                                            <td className={cn(TD, 'text-right font-semibold text-red-600')}>{r.qtyOut ? fmt(r.qtyOut) : ''}</td>
                                            <td className={cn(TD, 'text-right text-gray-800')}>{fmt(r.saldo)}</td>
                                            <td className={TD}>
                                                <div className="flex flex-col">
                                                    <span className="font-medium text-gray-800">{r.noTransaksi ?? r.note ?? '-'}</span>
                                                    {(r.usage) && (
                                                        <span className="text-xs text-gray-500">{[r.usage && `${r.usage}`]}</span>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}

                                    {filteredKartu.rows.length === 0 && (
                                        <tr><td colSpan={8} className="px-6 py-10 text-center text-gray-400 italic">{hasTextFilters ? 'Tidak ada mutasi yang sesuai filter.' : 'Belum ada mutasi untuk barang ini.'}</td></tr>
                                    )}

                                    <tr className="bg-gray-50/60 border-t border-gray-200">
                                        <td colSpan={4} className={cn(TD, 'font-semibold text-gray-700')}>{hasTextFilters ? 'Total hasil filter / Saldo akhir periode' : 'Total / Saldo akhir'}</td>
                                        <td className={cn(TD, 'text-right font-bold text-green-600')}>{fmt(filteredKartu.totalIn)}</td>
                                        <td className={cn(TD, 'text-right font-bold text-red-600')}>{fmt(filteredKartu.totalOut)}</td>
                                        <td className={cn(TD, 'text-right text-gray-800')}>{fmt(filteredKartu.saldoAkhir)}</td>
                                        <td className={TD} />
                                    </tr>
                                </>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
