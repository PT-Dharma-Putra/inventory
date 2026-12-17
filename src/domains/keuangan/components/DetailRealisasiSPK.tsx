"use client";

import { TABLE, THEAD, TH, TD, TD_EMPTY, TR, CELL_NUMBER } from '@/shared/components/table-styles';
import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { formatRupiah } from '@/domains/ppic/data/dokubah';
import {
    loadAllItems, loadItemSpk, loadRincianPerItem, loadRincianSpk, realisasiSpkPath, statusRealisasi,
    type RincianRow,
} from '@/domains/inventory/components/RealisasiSPK';
import { exportRincianExcel, printRincianPdf } from '@/domains/inventory/export/realisasi';
import { useApiData } from '@/shared/lib/use-api-data';
import SearchableSelect from '@/shared/components/SearchableSelect';
import { ExportExcellButton, PrintPdfButton } from '@/shared/components/Tombol';
import Notice from "@/shared/components/Notice";

const SEMUA = '__semua__';
const SUMBER_DATA_NOTICE =
    'Total SPK dihitung dari dokubah, sedangkan biaya per item dihitung dari transaksi barang keluar. Angka keduanya bisa berbeda.';
const selectClass =
    'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 bg-white ' +
    'focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors';

type Mode = 'biaya' | 'material';

// Route: /dashboard/keuangan/laporan/realisasi-spk/[id], id = No. SPK.
// key={id} membuat ulang komponen saat pindah SPK, sehingga filter mulai dari awal.
export default function DetailRealisasiSPKPage() {
    const { id: rawId } = useParams<{ id: string }>();
    const noSpk = decodeURIComponent(rawId ?? '');
    return <RincianSpkDetail key={noSpk} noSpk={noSpk} mode="biaya" backHref={realisasiSpkPath} />;
}

export function RincianSpkDetail({ noSpk, mode, backHref }: {
    noSpk: string;
    mode: Mode;
    backHref: string;
}) {
    const [hanyaTerpakai, setHanyaTerpakai] = useState(true);
    const [itemDipilih, setItemDipilih] = useState(SEMUA);
    const [printError, setPrintError] = useState('');

    // Master barang untuk kode, nama, satuan, dan harga
    const { data: items, loading: loadingItems, error: errItems } = useApiData(
        loadAllItems,
        'rincian-items',
        'Gagal memuat data barang.',
    );

    const { data: rincian, loading, error } = useApiData(
        () =>
            items
                ? loadRincianSpk(noSpk, items)
                : Promise.resolve(null),
        `rincian|${noSpk}|${items ? 'ok' : 'tunggu'}`,
        'Gagal memuat rincian SPK.',
    );

    // Pengambilan per item, dari transaksi barang keluar SPK ini
    const { data: perItem, loading: loadingPerItem } = useApiData(
        () =>
            items
                ? loadRincianPerItem(noSpk, items)
                : Promise.resolve(null),
        `per-item|${noSpk}|${items ? 'ok' : 'tunggu'}`,
        'Gagal memuat pengambilan per item.',
    );

    const { data: daftarItem } = useApiData(
        () => loadItemSpk(noSpk),
        `produk-spk|${noSpk}`,
        'Gagal memuat daftar item SPK.',
    );

    const opsiItem = useMemo(() => {
        const mapItem = new Map<string, string>();

        (daftarItem ?? []).forEach((item) => {
            const raw = item.name?.trim();
            if (raw) {
                mapItem.set(raw.toLowerCase(), raw);
            }
        });

        if (perItem) {
            for (const key of perItem.keys()) {
                const raw = key?.trim();
                if (raw && !mapItem.has(raw.toLowerCase())) {
                    mapItem.set(raw.toLowerCase(), raw);
                }
            }
        }

        return [
            { value: SEMUA, label: 'Semua item' },
            ...Array.from(mapItem.values())
                .map((label) => ({
                    value: label,
                    label,
                }))
                .sort((a, b) => a.label.localeCompare(b.label)),
        ];
    }, [daftarItem, perItem]);

    const sumberBaris: RincianRow[] = useMemo(() => {
        if (itemDipilih === SEMUA) {
            return rincian?.rows ?? [];
        }
        if (!perItem) return [];

        const target = itemDipilih.trim().toLowerCase();
        const direct = perItem.get(target);
        if (direct) return direct;

        // Exact match case-insensitive
        for (const [k, v] of perItem.entries()) {
            if (k?.trim().toLowerCase() === target) {
                return v;
            }
        }

        // Partial match jika nama di tracking sedikit berbeda dengan transaksi barang keluar
        for (const [k, v] of perItem.entries()) {
            const keyNorm = k?.trim().toLowerCase();
            if (keyNorm && (keyNorm.includes(target) || target.includes(keyNorm))) {
                return v;
            }
        }

        return [];
    }, [itemDipilih, perItem, rincian]);

    const rows = useMemo(
        () => sumberBaris.filter((r) => !hanyaTerpakai || r.qty > 0),
        [sumberBaris, hanyaTerpakai],
    );
    const totalTampil = rows.reduce((s, r) => s + r.biaya, 0);
    const labelItem = itemDipilih === SEMUA ? undefined : itemDipilih;

    const memuat = loadingItems || loading || loadingPerItem || (!rincian && !error && !errItems);
    const galat = errItems || error;

    // Anggaran bisa null; sisa dan status baru dihitung kalau anggaran sudah ada
    const sisa = rincian && rincian.anggaran !== null ? rincian.anggaran - rincian.totalBiaya : null;
    const status = rincian && rincian.anggaran !== null ? statusRealisasi(rincian.anggaran, rincian.totalBiaya) : null;

    const handleExcel = () =>
        rincian && exportRincianExcel(mode, { ...rincian, totalBiaya: totalTampil }, rows);
    const handlePdf = async () => {
        if (!rincian) return;
        setPrintError('');
        try {
            await printRincianPdf(mode, { ...rincian, totalBiaya: totalTampil }, rows);
        } catch (err) {
            setPrintError(err instanceof Error ? err.message : 'Gagal mencetak PDF.');
        }
    };

    const info: [string, React.ReactNode][] = rincian
        ? mode === 'biaya'
            ? [
                ['No. SPK', rincian.noSpk],
                ['Client', rincian.client],
                ['Anggaran', rincian.anggaran === null ? '-' : formatRupiah(rincian.anggaran)],
                ['Realisasi', formatRupiah(rincian.totalBiaya)],
                ['Sisa Anggaran', sisa === null ? '-' : <span key="s" className={sisa < 0 ? 'text-red-600' : ''}>{formatRupiah(sisa)}</span>],
                ['Status', status === null ? '-' : <span key="st" className={status === 'Rugi' ? 'text-red-600' : 'text-green-700'}>{status}</span>],
            ]
            : [
                ['No. SPK', rincian.noSpk],
                ['Client', rincian.client],
                ['Material terpakai', `${rincian.rows.filter((r) => r.qty > 0).length} dari ${rincian.rows.length}`],
            ]
        : [];

    return (
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
            <Link href={backHref} className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-900 mb-4">
                <ArrowLeft className="w-4 h-4" /> Kembali ke daftar
            </Link>

            {mode === 'biaya' && (
                <Notice tone="warning" title="Total SPK dan biaya item bisa berbeda" className="mb-4">
                    {SUMBER_DATA_NOTICE}
                </Notice>
            )}

            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col">
                <div className="p-5 border-b border-gray-100 bg-gray-50/50 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                    <div className="w-full lg:w-96">
                        <label className="block text-xs text-gray-600 mb-1">Pilih Item Barang</label>
                        <SearchableSelect
                            value={itemDipilih}
                            onChange={(v) => setItemDipilih(v || SEMUA)}
                            options={opsiItem}
                            placeholder="Semua item"
                            emptyText="Item tidak ditemukan"
                            aria-label="Pilih Item Barang"
                            className={selectClass}
                        />
                    </div>
                    <div className="flex flex-wrap items-center gap-2 ml-auto">
                        <label className="inline-flex items-center gap-2 text-sm text-gray-700 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={hanyaTerpakai}
                                onChange={(e) => setHanyaTerpakai(e.target.checked)}
                                className="w-4 h-4 accent-primary"
                            />
                            Hanya yang terpakai
                        </label>
                        <ExportExcellButton onClick={handleExcel} disabled={memuat || !rincian} />
                        <PrintPdfButton onClick={handlePdf} disabled={memuat || !rincian} />
                    </div>
                </div>

                {printError && <p role="alert" className="px-5 py-2 text-sm text-red-600 border-b border-gray-100">{printError}</p>}

                {rincian && (
                    <dl className="grid grid-cols-2 md:grid-cols-6 gap-x-8 gap-y-3 px-5 py-4 border-b border-gray-100 text-sm">
                        {info.map(([k, v]) => (
                            <div key={k} className="flex flex-col">
                                <dt className="text-gray-500">{k}</dt>
                                <dd className="font-semibold text-gray-900">{v}</dd>
                            </div>
                        ))}
                    </dl>
                )}

                <div className="overflow-x-auto">
                    <table className={`${TABLE} whitespace-nowrap`}>
                        <thead className={THEAD}>
                            <tr>
                                <th className={`${TH} w-14`}>No</th>
                                <th className={TH}>Kode Barang</th>
                                <th className={TH}>{mode === 'biaya' ? 'Nama Barang' : 'Nama Bahan'}</th>
                                <th className={TH}>Satuan</th>
                                {mode === 'biaya' ? (
                                    <>
                                        <th className={`${TH} text-right`}>Harga Satuan</th>
                                        <th className={`${TH} text-right`}>Jumlah</th>
                                        <th className={`${TH} text-right`}>Biaya</th>
                                    </>
                                ) : (
                                    <th className={`${TH} text-right`}>Terpakai</th>
                                )}
                            </tr>
                        </thead>
                        <tbody>
                            {(memuat || galat || rows.length === 0) && (
                                <tr>
                                    <td colSpan={mode === 'biaya' ? 7 : 5} className={`${TD_EMPTY} ${galat ? 'text-red-500' : ''}`}>
                                        {memuat ? 'Memuat data...' : galat || 'Tidak ada barang untuk SPK ini.'}
                                    </td>
                                </tr>
                            )}
                            {!memuat && !galat && rows.map((r, i) => (
                                <tr key={`${r.kode}-${i}`} className={TR}>
                                    <td className={`${TD} text-gray-500`}>{i + 1}</td>
                                    <td className={`${TD} font-mono text-xs text-gray-600`}>{r.kode}</td>
                                    <td className={`${TD} font-medium text-gray-900`}>{r.nama}</td>
                                    <td className={`${TD} text-gray-600`}>{r.satuan}</td>
                                    {mode === 'biaya' ? (
                                        <>
                                            <td className={`${TD} ${CELL_NUMBER}`}>{formatRupiah(r.harga)}</td>
                                            <td className={`${TD} ${CELL_NUMBER}`}>{r.qty.toLocaleString('id-ID')}</td>
                                            <td className={`${TD} ${CELL_NUMBER} font-semibold text-gray-900`}>{formatRupiah(r.biaya)}</td>
                                        </>
                                    ) : (
                                        <td className={`${TD} ${CELL_NUMBER} font-semibold`}>{r.qty.toLocaleString('id-ID')}</td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                        {mode === 'biaya' && !memuat && !galat && rows.length > 0 && (
                            <tfoot className="bg-gray-50 border-t-2 border-gray-200 font-bold text-gray-900">
                                <tr>
                                    <td colSpan={6} className={TD}>
                                        Total biaya{labelItem ? ` · ${labelItem}` : ''}
                                    </td>
                                    <td className={`${TD} ${CELL_NUMBER}`}>{formatRupiah(totalTampil)}</td>
                                </tr>
                            </tfoot>
                        )}
                    </table>
                </div>
            </div>
        </div>
    );
}