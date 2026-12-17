"use client";

import { Button } from '@/components/ui/button';
import { useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { FileDown, FileSpreadsheet, Upload } from 'lucide-react';
import DataTable from '@/shared/components/DataTable';
import Modal from '@/shared/components/Modal';
import { ApiError } from '@/shared/lib/api-client';
import {
    parseSupplierRow, supplierTemplateExample, supplierTemplateHeaders, type SupplierImportRow,
} from '@/domains/purchasing/modal/supplier';

const MAX_BYTES = 5 * 1024 * 1024;
const PREVIEW_ROWS = 10;

export default function ImportSupplierModal({ onClose, onNext }: {
    onClose: () => void;
    onNext: (rows: SupplierImportRow[]) => void;
}) {
    const inputRef = useRef<HTMLInputElement>(null);
    const [fileName, setFileName] = useState('');
    const [rows, setRows] = useState<SupplierImportRow[]>([]);
    const [errors, setErrors] = useState<string[]>([]);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const downloadTemplate = () => {
        const sheet = XLSX.utils.aoa_to_sheet([supplierTemplateHeaders, supplierTemplateExample]);
        const book = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(book, sheet, 'Template');
        XLSX.writeFile(book, 'Template_Import_Supplier.xlsx');
    };

    const handleFile = async (file: File | null) => {
        setRows([]);
        setErrors([]);
        setError('');
        setFileName(file?.name ?? '');
        if (!file) return;
        if (!/\.(xlsx|xls)$/i.test(file.name)) {
            setError('File harus berformat .xlsx atau .xls');
            return;
        }
        if (file.size > MAX_BYTES) {
            setError('Ukuran file maksimal 5 MB');
            return;
        }
        setBusy(true);
        try {
            const book = XLSX.read(await file.arrayBuffer(), { type: 'array' });
            const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(book.Sheets[book.SheetNames[0]], { defval: '' });
            if (raw.length === 0) {
                setError('File kosong atau tidak ada data.');
                return;
            }
            const ok: SupplierImportRow[] = [];
            const errs: string[] = [];
            raw.forEach((r, i) => {
                try {
                    ok.push(parseSupplierRow(r, i + 2));
                } catch (e) {
                    errs.push(e instanceof Error ? e.message : `Baris ${i + 2} tidak valid`);
                }
            });
            setRows(ok);
            setErrors(errs);
        } catch (e) {
            setError(e instanceof ApiError ? e.message : 'Gagal membaca file. Pastikan formatnya sesuai template.');
        } finally {
            setBusy(false);
        }
    };

    const canNext = rows.length > 0 && errors.length === 0 && !busy;

    return (
        <Modal
            title="Import Data Supplier"
            onClose={onClose}
            size="lg"
            footer={
                <>
                    <Button type="button" variant="outline" onClick={onClose}>
                        Batal
                    </Button>
                    <Button type="button" disabled={!canNext} onClick={() => onNext(rows)}>
                        Lanjut ke Mapping
                    </Button>
                </>
            }
        >
            <div className="flex items-center justify-between gap-3 p-3 border border-gray-200 rounded-xl mb-4">
                <div>
                    <p className="text-sm font-semibold text-gray-800">1. Download template</p>
                    <p className="text-xs text-gray-500">Isi data sesuai format kolom template.</p>
                </div>
                <Button type="button" variant="outline" onClick={downloadTemplate}>
                    <FileDown className="w-4 h-4" /> Template
                </Button>
            </div>

            <div className="p-3 border border-gray-200 rounded-xl mb-4">
                <p className="text-sm font-semibold text-gray-800 mb-2">2. Pilih file</p>
                <div className="flex items-center gap-3">
                    <Button type="button" variant="outline" onClick={() => inputRef.current?.click()} disabled={busy}>
                        <Upload className="w-4 h-4" /> Pilih file
                    </Button>
                    <span className="text-xs text-gray-500 truncate">{fileName || 'Belum ada file dipilih'}</span>
                    <input ref={inputRef} type="file" accept=".xlsx,.xls" className="hidden"
                        onChange={(e) => { handleFile(e.target.files?.[0] ?? null); e.target.value = ''; }} />
                </div>
                {busy && <p className="mt-2 text-xs text-gray-500">Membaca file...</p>}
                {error && <p role="alert" className="mt-2 text-xs text-red-600">{error}</p>}
                {rows.length > 0 && errors.length === 0 && (
                    <p className="mt-2 flex items-center gap-1.5 text-xs text-green-700">
                        <FileSpreadsheet className="w-4 h-4" /> {rows.length} baris siap diproses
                    </p>
                )}
            </div>

            {rows.length > 0 && (
                <div className="mb-4">
                    <p className="text-sm font-semibold text-gray-800 mb-2">3. Preview ({rows.length} baris, {Math.min(PREVIEW_ROWS, rows.length)} ditampilkan)</p>
                    <div className="max-h-64 overflow-auto border border-gray-200 rounded-xl">
                        <DataTable
                            rows={rows.slice(0, PREVIEW_ROWS)}
                            rowKey={(r) => rows.indexOf(r)}
                            stickyHeader
                            columns={[
                                { key: 'name', label: 'Nama Supplier', className: 'font-medium text-gray-900', render: (r) => r.name },
                                { key: 'address', label: 'Alamat', render: (r) => r.address },
                                { key: 'npwp', label: 'NPWP Badan', className: 'font-mono', render: (r) => r.npwp },
                                { key: 'npwpPerorangan', label: 'NPWP Perorangan', className: 'font-mono', render: (r) => r.npwpPerorangan },
                                { key: 'nik', label: 'NIK', className: 'font-mono', render: (r) => r.nik },
                            ]}
                        />
                    </div>
                </div>
            )}

            {errors.length > 0 && (
                <ul className="max-h-32 overflow-y-auto p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl list-disc list-inside">
                    {errors.slice(0, 20).map((er, i) => <li key={i}>{er}</li>)}
                    {errors.length > 20 && <li>...dan {errors.length - 20} error lain</li>}
                </ul>
            )}
        </Modal>
    );
}