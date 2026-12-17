"use client";

import { useAuthUser, useCan } from '@/domains/auth/user-context';
import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { createLocation, deleteLocation, importLocationData, listLocations, updateLocation } from '../api';
import { useClampPage } from '@/shared/lib/use-page';
import Pagination from '@/shared/components/Pagination';
import ScrollableTable, { STICKY_HEAD_CLASS } from '@/shared/components/ScrollableTable';
import DetailSheet from '@/shared/components/DetailSheet';
import { useDetailParam } from "@/shared/hooks/useDetailParam";
import DataBarangToolbar from './data-barang/DataBarangToolbar';
import Modal from '@/shared/components/Modal';
import { confirmAction } from '@/shared/components/ConfirmHost';
import SortableTh, { useSort } from '@/shared/components/SortableTh';
import { useBatchEdit } from '@/shared/components/EditModeBar';
import { ApiError } from '@/shared/lib/api-client';
import { useApiData } from '@/shared/lib/use-api-data';
import { ImportExcelButton } from '@/shared/components/ImportExcelButton';
import BatchLokasiModal from './BatchLokasiModal';
import BarangLokasi, { DaftarBarangLokasi } from './BarangLokasi';
import { Button } from '@/components/ui/button';
import { FORM_ERROR, FORM_FOOTER, INPUT, LABEL } from '@/shared/components/form-styles';
import { cn } from '@/lib/utils';
import { pin, PIN_TINT, ROW_IGNORE, TABLE, TD, TD_EMPTY, TH, THEAD, TR } from '@/shared/components/table-styles';

const W = { no: 64, kode: 150, nama: 130, nomor: 130, ket: 180, info: 300, aksi: 150 };
import PageTitle from '@/shared/components/PageTitle';

// ---------- Import Excel ----------
export type LocationDataImportRow = {
  code?: string;
  NamaRak: string;
  NomorRak: string; // contoh "1.2" (kolom.baris)
  description?: string;
};

export const LocationTemplateHeaders = ['Nama Rak', 'Kolom', 'Baris'];
export const LocationTemplateExample = ['A', 1, 1];

export function LocationData(r: Record<string, unknown>, rowNumber: number): LocationDataImportRow {
  const NamaRak = String(r['Nama Rak'] ?? '').trim().toUpperCase();
  const kolom = String(r['Kolom'] ?? '').trim() || '1'; // kosong = kolom 1
  const baris = String(r['Baris'] ?? '').trim();

  if (!/^[A-Z]+$/.test(NamaRak)) throw new Error(`Baris ${rowNumber}: Nama Rak harus huruf kapital, contoh A`);
  if (!/^[1-9]\d*$/.test(kolom)) throw new Error(`Baris ${rowNumber}: Kolom harus angka mulai dari 1`);
  if (!/^[1-9]\d*$/.test(baris)) throw new Error(`Baris ${rowNumber}: Baris harus angka mulai dari 1`);

  return { code: `${NamaRak}.${kolom}.${baris}`, NamaRak, NomorRak: `${kolom}.${baris}` };
}

// ---------- Kode lokasi ----------
// Format: [nama rak].[kolom (opsional, default 1)].[baris]. Kolom dan baris minimal 1, tanpa nol di depan.
const KODE_LOKASI = /^([A-Z]+)\.(?:([1-9]\d*)\.)?([1-9]\d*)$/;
const CONTOH_KODE = 'Contoh: A.2 (kolom otomatis 1) atau A.3.2 (rak A, kolom 3, baris 2). Kolom dan baris mulai dari 1.';

function parseKodeLokasi(raw: string) {
  const m = KODE_LOKASI.exec(raw.trim().toUpperCase());
  if (!m) return null;
  const [, rackName, kolomRaw, baris] = m;
  const kolom = kolomRaw ?? '1';
  return {
    rackName,
    kolom,
    baris,
    kolomOtomatis: kolomRaw === undefined,
    rackNumber: `${kolom}.${baris}`,        // contoh "1.2"
    code: `${rackName}.${kolom}.${baris}`,   // contoh "A.1.2"
  };
}

const emptyModal = { kode: "", keterangan: "" };

export default function DataLokasiGudang() {
  return <DataLokasi />;
}

export function DataLokasi() {
  const canDelete = useCan('location.delete');
  const canCreate = useCan('location.create');
  const canUpdate = useCan('location.update');
  // Import Excel dan hapus lokasi hanya untuk role Superadmin, bukan sekadar pemegang permission.
  const isSuperadmin = useAuthUser()?.isSuperadmin === true;
  const { sort, toggle, params: sortParams } = useSort();
  const edit = useBatchEdit();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [pendingLeave, setPendingLeave] = useState<(() => void) | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isBatchOpen, setIsBatchOpen] = useState(false);
  const [modalData, setModalData] = useState(emptyModal);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  // Lokasi yang detailnya terbuka di panel kanan (dari data baris, tanpa panggilan API baru).
  const { detailNo: detailId, show: setDetailId } = useDetailParam();

  const kodePreview = parseKodeLokasi(modalData.kode);

  // Timer otomatis untuk menghilangkan alert setelah 4 detik
  React.useEffect(() => {
    if (formError || actionError) {
      const timer = setTimeout(() => {
        setFormError("");
        setActionError("");
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [formError, actionError]);

  const { data: loaded, loading, error: loadError, reload } = useApiData(
    () => listLocations({ search: searchQuery || undefined, page, pageSize, ...sortParams }),
    `${searchQuery}|${JSON.stringify(sortParams)}|${page}`,
    "Gagal memuat data lokasi.",
  );
  const dataLokasi = loaded?.rows ?? [];
  useClampPage(page, loaded?.total ?? 0, pageSize, setPage);
  const error = formError || loadError || actionError;

  const cancelEdit = () => {
    edit.cancel();
    setEditingId(null);
  };
  // Pencarian, pengurutan, dan paginasi tidak boleh membuang perubahan tanpa konfirmasi.
  const leaveRows = (apply: () => void) => {
    if (edit.saving) return;
    if (edit.dirty > 0) {
      setPendingLeave(() => apply);
      return;
    }
    cancelEdit();
    apply();
  };
  const sortBy = (by: string) => leaveRows(() => { toggle(by); setPage(1); });

  const closeModal = () => {
    setIsModalOpen(false);
    setFormError("");
    setModalData(emptyModal);
  };

  const handleSimpan = async () => {
    if (!kodePreview) {
      setFormError(`Format kode tidak sesuai. ${CONTOH_KODE}`);
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      const { rackName, rackNumber, code } = kodePreview;
      await createLocation({
        code,
        rackName,
        rackNumber,
        ...(modalData.keterangan.trim() && { description: modalData.keterangan.trim() }),
      });
      closeModal();
      reload();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Gagal menyimpan lokasi.");
    } finally {
      setSaving(false);
    }
  };

  const simpanBaris = async () => {
    if (!canUpdate || editingId === null || edit.saving) return;
    let succeeded = true;
    await edit.save(async (id, patch) => {
      const row = dataLokasi.find((l) => l.id === id);
      try {
        if (!row) throw new Error("Data lokasi tidak ditemukan. Muat ulang halaman.");
        const rackName = (patch.rackName ?? row.rackName).trim().toUpperCase();
        const rackNumber = (patch.rackNumber ?? row.rackNumber).trim();
        if (!/^[A-Z]+$/.test(rackName) || !/^[1-9]\d*\.[1-9]\d*$/.test(rackNumber)) {
          throw new Error("Nama rak harus berupa huruf A–Z dan nomor rak harus Kolom.Baris, mulai dari 1 tanpa nol di depan.");
        }
        const description = 'description' in patch ? patch.description.trim() || null : undefined;
        await updateLocation(id, {
          code: `${rackName}.${rackNumber}`,
          rackName,
          rackNumber,
          ...(description !== undefined && { description }),
        });
      } catch (err) {
        succeeded = false;
        throw err;
      }
    }, () => {
      if (succeeded) {
        setEditingId(null);
        reload();
      }
    });
  };

  const handleHapus = async (id: number) => {
    if (!(await confirmAction({ title: 'Hapus lokasi', description: 'Apakah Anda yakin ingin menghapus data ini?', confirmLabel: 'Hapus', destructive: true }))) return;
    try {
      await deleteLocation(id);
      reload();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Gagal menghapus lokasi.");
    }
  };

  const detailIndex = detailId === null ? -1 : dataLokasi.findIndex((l) => l.id === detailId);
  const detailLokasi = detailIndex >= 0 ? dataLokasi[detailIndex] : null;
  // Kolom Aksi hanya muncul saat ada baris dalam mode edit inline (Simpan/Batal).
  const showAksi = editingId !== null;
  const widths = [W.no, W.kode, W.nama, W.nomor, W.ket, W.info, ...(showAksi ? [W.aksi] : [])];
  const P = (i: number, head = false) => pin(widths, i, 2, showAksi ? 1 : 0, head);
  const at = (i: number, cls = '', head = false) => ({ className: cn(cls, P(i, head).className), style: P(i, head).style });
  const sel = "w-full border border-gray-200 rounded-lg py-1.5 px-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary";

  return (
    <div className="-m-4 md:-m-6 flex flex-col animate-in fade-in duration-500">
      <PageTitle
        title="Data lokasi"
        description="Kelola kode lokasi rak penyimpanan beserta keterangannya."
        actions={<>
          {isSuperadmin && canCreate && (
            <ImportExcelButton
              templateHeaders={LocationTemplateHeaders}
              templateExample={LocationTemplateExample}
              templateFilename="Template_Import_Lokasi.xlsx"
              parseRow={LocationData}
              previewColumns={[
                { header: 'Nama Rak', value: (r) => r.NamaRak },
                { header: 'Nomor Rak', value: (r) => r.NomorRak },
              ]}
              onSave={async (rows) => {
                const res = await importLocationData(rows);
                const dilewati = res.skipped.length > 0
                  ? `, ${res.skipped.length} dilewati karena kodenya sudah ada: ${res.skipped.map((s) => s.code).join(", ")}`
                  : "";
                setNotice(`${res.created} lokasi ditambahkan${dilewati}`);
              }}
              onSuccess={() => reload()}
            />
          )}
          {canCreate && (
            <>
              <Button size="lg" onClick={() => setIsBatchOpen(true)} variant="outline" className="ml-1 flex items-center gap-2">
                <Plus className="w-4 h-4" strokeWidth={2.5} />
                Batch
              </Button>
              <Button size="lg" onClick={() => { setModalData(emptyModal); setFormError(""); setIsModalOpen(true); }} className="ml-1 flex items-center gap-2">
                <Plus className="w-4 h-4" strokeWidth={2.5} />
                Data
              </Button>
            </>
          )}
        </>}
      />

      <div className="flex flex-col">
        <DataBarangToolbar
          searchValue={searchQuery}
          onSearchChange={(query) => leaveRows(() => { setSearchQuery(query); setPage(1); })}
          placeholder="Cari..."
        />

        {notice && (
          <div className="mx-6 mt-4 p-3 bg-green-50 text-green-700 text-sm rounded-lg flex items-start justify-between gap-3">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice(null)} aria-label="Tutup notifikasi" className="font-bold leading-none text-green-700 hover:text-green-900">×</button>
          </div>
        )}

        {error && !isModalOpen && (
          <div className="mx-6 mt-4 p-3 bg-red-50 border border-red-100 text-red-600 text-sm rounded-lg font-medium transition-all duration-300 animate-in fade-in slide-in-from-top-1">{error}</div>
        )}

        <ScrollableTable ariaLabel="Tabel data lokasi" reserve={96}>
          <table className={cn(TABLE, 'table-fixed')} style={{ minWidth: widths.reduce((x, y) => x + y, 0) }}>
            <colgroup>
              {widths.map((w, i) => <col key={i} style={i === 5 ? undefined : { width: w }} />)}
            </colgroup>
            <thead className={`${STICKY_HEAD_CLASS} ${THEAD}`}>
              <tr>
                <th scope="col" {...at(0, cn(TH, 'text-center'), true)}>No</th>
                <SortableTh label="Kode Lokasi" sortKey="code" sort={sort} onSort={sortBy} {...at(1, cn(TH, 'whitespace-nowrap'), true)} />
                <SortableTh label="Nama Rak" sortKey="rackName" sort={sort} onSort={sortBy} {...at(2, cn(TH, 'whitespace-nowrap'), true)} />
                <SortableTh label="Nomer Rak" sortKey="rackNumber" sort={sort} onSort={sortBy} {...at(3, cn(TH, 'whitespace-nowrap'), true)} />
                <SortableTh label="Keterangan" sortKey="description" sort={sort} onSort={sortBy} {...at(4, cn(TH, 'whitespace-nowrap'), true)} />
                <th scope="col" {...at(5, cn(TH, 'text-left whitespace-nowrap'), true)}>Informasi Barang</th>
                {showAksi && <th scope="col" {...at(6, cn(TH, 'text-center whitespace-nowrap'), true)}>Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={widths.length} className={TD_EMPTY}>Memuat data...</td></tr>
              )}
              {!loading && dataLokasi.length === 0 && (
                <tr><td colSpan={widths.length} className={TD_EMPTY}>Belum ada data lokasi.</td></tr>
              )}
              {!loading && dataLokasi.map((item, i) => {
                const isEditing = canUpdate && editingId === item.id;
                const nama = edit.value(item.id, "rackName", item.rackName);
                const nomor = edit.value(item.id, "rackNumber", item.rackNumber);
                return (
                  <tr
                    key={item.id}
                    className={cn(TR, 'transition-colors', editingId === null && 'cursor-pointer', edit.isDirty(item.id) && 'bg-amber-50 [--pin-bg:#fffbeb]', item.id === detailId && `${PIN_TINT} shadow-[inset_3px_0_0_var(--primary)]`)}
                    tabIndex={editingId === null ? 0 : undefined}
                    onClick={(event) => {
                      if (editingId !== null || !event.currentTarget.contains(event.target as Node) || (event.target as Element).closest(ROW_IGNORE)) return;
                      setDetailId(item.id);
                    }}
                    onKeyDown={(event) => {
                      if (editingId !== null || event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
                      event.preventDefault();
                      setDetailId(item.id);
                    }}
                  >
                    <td {...at(0, cn(TD, 'text-center text-gray-500'))}>{(page - 1) * pageSize + i + 1}</td>
                    <td {...at(1, cn(TD, 'text-gray-900 font-semibold whitespace-normal wrap-break-word'))}>
                      {isEditing ? `${nama}.${nomor}` : item.code}
                      {edit.errors[item.id] && <p className="text-xs font-normal text-red-600">{edit.errors[item.id]}</p>}
                    </td>
                    <td {...at(2, cn(TD, 'text-gray-600 whitespace-normal wrap-break-word'))}>
                      {isEditing ? (
                        <input disabled={edit.saving} aria-label={`Nama rak ${item.code}`} className={sel} maxLength={10} value={nama} onChange={(e) => edit.set(item.id, "rackName", e.target.value.toUpperCase(), item.rackName)} />
                      ) : item.rackName}
                    </td>
                    <td {...at(3, cn(TD, 'text-gray-600 whitespace-normal wrap-break-word'))}>
                      {isEditing ? (
                        <input disabled={edit.saving} aria-label={`Nomer rak ${item.code}`} className={sel} maxLength={10} placeholder="Kolom.Baris" value={nomor} onChange={(e) => edit.set(item.id, "rackNumber", e.target.value, item.rackNumber)} />
                      ) : item.rackNumber}
                    </td>
                    <td {...at(4, cn(TD, 'text-gray-600'))}>
                      {isEditing ? (
                        <input disabled={edit.saving} aria-label={`Keterangan ${item.code}`} className={sel} maxLength={255} placeholder="Opsional" value={edit.value(item.id, "description", item.description ?? "")} onChange={(e) => edit.set(item.id, "description", e.target.value, item.description ?? "")} />
                      ) : (
                        <span className="block text-sm wrap-break-word whitespace-normal">
                          {item.description || "-"}
                        </span>
                      )}
                    </td>
                    <td {...at(5, cn(TD, 'text-gray-600 overflow-hidden'))}><BarangLokasi location={item} /></td>
                    {showAksi && <td {...at(6, cn(TD, 'text-center text-gray-600 whitespace-nowrap'))}>
                      {isEditing && (
                        <div className="flex flex-wrap items-center justify-center gap-2">
                          <button
                            type="button"
                            disabled={edit.saving}
                            onClick={() => void simpanBaris()}
                            className="px-3 py-1 bg-green-50 text-green-700 font-bold rounded-lg text-xs hover:bg-green-100 border border-green-100 disabled:opacity-50"
                          >
                            Simpan
                          </button>
                          <button
                            type="button"
                            disabled={edit.saving}
                            onClick={cancelEdit}
                            className="px-3 py-1 bg-gray-50 text-gray-600 font-bold rounded-lg text-xs hover:bg-gray-100 border border-gray-200 disabled:opacity-50"
                          >
                            Batal
                          </button>
                        </div>
                      )}
                    </td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </ScrollableTable>
        <Pagination page={page} pageSize={pageSize} total={loaded?.total ?? 0} onPageChange={(p) => leaveRows(() => setPage(p))} />
      </div>

      {detailLokasi && (
        <DetailSheet
          open
          onOpenChange={(open) => { if (!open) setDetailId(null); }}
          title={detailLokasi.code}
          subtitle={`Rak ${detailLokasi.rackName}`}
          position={{ index: detailIndex, total: dataLokasi.length }}
          onPrev={detailIndex > 0 ? () => setDetailId(dataLokasi[detailIndex - 1].id) : undefined}
          onNext={detailIndex < dataLokasi.length - 1 ? () => setDetailId(dataLokasi[detailIndex + 1].id) : undefined}
          footer={(canUpdate || (isSuperadmin && canDelete)) ? (
            <div className="flex flex-wrap items-center justify-end gap-2">
              {isSuperadmin && canDelete && (
                <Button type="button" variant="outline" size="sm" className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => { const id = detailLokasi.id; setDetailId(null); void handleHapus(id); }}>
                  {`Hapus lokasi ${detailLokasi.code}`}
                </Button>
              )}
              {canUpdate && (
                <Button type="button" size="sm" onClick={() => { edit.cancel(); setEditingId(detailLokasi.id); setDetailId(null); }}>
                  {`Edit lokasi ${detailLokasi.code}`}
                </Button>
              )}
            </div>
          ) : undefined}
        >
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 text-sm">
            {([
              ['Kode lokasi', detailLokasi.code],
              ['Nama rak', detailLokasi.rackName],
              ['Nomer rak', detailLokasi.rackNumber],
              ['Keterangan', detailLokasi.description || '-'],
            ] as const).map(([k, v]) => (
              <div key={k} className="flex flex-col">
                <dt className="text-gray-500">{k}</dt>
                <dd className="font-semibold text-gray-900 break-words">{v}</dd>
              </div>
            ))}
          </dl>
          <section className="mt-6">
            <h3 className="mb-2 text-sm font-semibold text-gray-900">Barang di lokasi ini</h3>
            <DaftarBarangLokasi location={detailLokasi} />
          </section>
        </DetailSheet>
      )}

      {pendingLeave && (
        <Modal title="Perubahan belum disimpan" onClose={() => setPendingLeave(null)} footer={
          <>
            <Button type="button" onClick={() => setPendingLeave(null)} variant="outline">Lanjut edit</Button>
            <Button type="button" onClick={() => { cancelEdit(); setPendingLeave(null); pendingLeave(); }}>Buang perubahan</Button>
          </>
        }>
          <p className="text-sm text-gray-600">Ada perubahan yang belum disimpan. Buang perubahan dan lanjutkan?</p>
        </Modal>
      )}

      {isBatchOpen && (
        <BatchLokasiModal
          onClose={() => setIsBatchOpen(false)}
          onSaved={(msg) => { setIsBatchOpen(false); setNotice(msg); reload(); }}
        />
      )}

      {isModalOpen && (
        <Modal title="Tambah data lokasi" onClose={() => { if (!saving) closeModal(); }}>
          <form onSubmit={(e) => { e.preventDefault(); void handleSimpan(); }} noValidate>
          <fieldset disabled={saving} className="min-w-0 border-0 p-0 m-0">
          <div className="mb-4">
            <label htmlFor="lokasi-kode" className={LABEL}>Kode Lokasi</label>
            <input
              id="lokasi-kode"
              type="text"
              autoFocus
              autoComplete="off"
              maxLength={20}
              placeholder="Contoh: A.2 atau A.1.2"
              value={modalData.kode}
              onChange={(e) => setModalData({ ...modalData, kode: e.target.value.toUpperCase().replace(/[^A-Z0-9.]/g, '') })}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void handleSimpan(); } }}
              className={`${INPUT} font-mono`}
            />
            {modalData.kode && (
              kodePreview ? (
                <p className="mt-2 text-xs text-gray-500">
                  Rak <b className="text-gray-800">{kodePreview.rackName}</b> · Kolom{' '}
                  <b className="text-gray-800">{kodePreview.kolom}</b>
                  {kodePreview.kolomOtomatis && ' (otomatis)'} · Baris <b className="text-gray-800">{kodePreview.baris}</b>
                  {' '}→ disimpan sebagai <b className="font-mono text-gray-800">{kodePreview.code}</b>
                </p>
              ) : (
                <p className="mt-2 text-xs text-red-600">Format belum sesuai. {CONTOH_KODE}</p>
              )
            )}
          </div>

          <div className="mb-4">
            <label htmlFor="lokasi-keterangan" className={LABEL}>Keterangan <span className="font-normal text-gray-400">(opsional)</span></label>
            <input
              id="lokasi-keterangan"
              type="text"
              maxLength={255}
              placeholder="Contoh: Rak A baris 1, bahan lembaran"
              className={INPUT}
              value={modalData.keterangan}
              onChange={(e) => setModalData({ ...modalData, keterangan: e.target.value })}
            />
          </div>

          {formError && (
            <div role="alert" className={FORM_ERROR}>{formError}</div>
          )}

          <div className={FORM_FOOTER}>
            <Button type="button" variant="outline" onClick={closeModal}>Batal</Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Menyimpan..." : "Simpan"}
            </Button>
          </div>
          </fieldset>
          </form>
        </Modal>
      )}
    </div>
  );
}
