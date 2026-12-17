"use client";

import DataTable, { type Column } from "@/shared/components/DataTable";
import ScrollableTable from "@/shared/components/ScrollableTable";
import DetailSheet from "@/shared/components/DetailSheet";
import { useDetailParam } from "@/shared/hooks/useDetailParam";
import { Button } from "@/components/ui/button";
import { FORM_ERROR, INPUT, LABEL } from "@/shared/components/form-styles";
import React, { useState } from "react";
import { Plus, Search, Trash2 } from "lucide-react";
import type { ItemLookup } from "@/domains/inventory/api";
import type { ListParams, PaginatedResult, SortParams } from "@/domains/inventory/types";
import { useClampPage } from '@/shared/lib/use-page';
import Modal from "@/shared/components/Modal";
import { confirmAction } from "@/shared/components/ConfirmHost";
import Pagination from "@/shared/components/Pagination";
import { useCan } from "@/domains/auth/user-context";
import { ApiError } from "@/shared/lib/api-client";
import { useApiData } from "@/shared/lib/use-api-data";
import { useSort } from "@/shared/components/SortableTh";
import EditModeBar, { useBatchEdit } from "@/shared/components/EditModeBar";
import PageTitle from '@/shared/components/PageTitle';

export type LookupConfig = {
  title: string; // "Kategori barang"
  singular: string; // "Kategori"
  example: string;
  maxLength: number; // mengikuti kolom BE (kategori 100, satuan 50)
  withPrefix?: boolean; // kategori: kolom Prefix (3 huruf kode barang)
  list: (params: ListParams & SortParams) => Promise<PaginatedResult<ItemLookup>>;
  create: (name: string, prefix?: string) => Promise<ItemLookup>;
  rename: (id: number, name: string, prefix?: string) => Promise<ItemLookup>;
  remove: (id: number) => Promise<void>;
};

// Prefix kode barang: huruf saja, huruf besar, maksimal 3. Kosong = default dari BE (3 huruf pertama nama).
const toPrefix = (value: string) => value.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase();

// Master daftar nama yang dirujuk barang (kategori, satuan). Tambah dan hapus saja; nama yang masih dipakai barang ditolak BE.
export default function MasterLookup({ config }: { config: LookupConfig }) {
  const { title, singular, example, maxLength, withPrefix = false, list, create, rename, remove } = config;
  const canCreate = useCan("item.create");
  const canUpdate = useCan("item.update");
  const canDelete = useCan("item.delete");
  const edit = useBatchEdit();
  const { sort, toggle, params: sortParams } = useSort();
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [search, setSearch] = useState("");
  const { data, loading, error, reload } = useApiData(
    () => list({ search: search.trim() || undefined, page, pageSize, ...sortParams }),
    `${search.trim()}|${JSON.stringify(sortParams)}|${page}`,
    `Gagal memuat data ${singular.toLowerCase()}.`,
  );
  useClampPage(page, data?.total ?? 0, pageSize, setPage);
  const [open, setOpen] = useState(false);
  const { detailNo: detailId, show: setDetailId } = useDetailParam();
  const [name, setName] = useState("");
  const [prefix, setPrefix] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [actionError, setActionError] = useState("");

  const shown = data?.rows ?? [];

  // Baris yang diedit disimpan per id; pindah halaman, cari, atau urutkan membuat baris itu tidak tampil lagi, jadi tanya dulu.
  const leaveRows = async (apply: () => void) => {
    if (edit.dirty > 0 && !(await confirmAction({ title: "Ada perubahan yang belum disimpan. Buang perubahan?", confirmLabel: "Buang", destructive: true }))) return;
    edit.cancel();
    apply();
  };

  const close = () => {
    setOpen(false);
    setName("");
    setPrefix("");
    setFormError("");
  };

  const save = async () => {
    const nama = name.trim();
    if (!nama) return setFormError(`Nama ${singular.toLowerCase()} wajib diisi.`);
    if (prefix && prefix.length !== 3) return setFormError("Prefix harus 3 huruf.");
    setSaving(true);
    setFormError("");
    try {
      await create(nama, prefix || undefined);
      close();
      reload();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : `Gagal menyimpan ${singular.toLowerCase()}.`);
    } finally {
      setSaving(false);
    }
  };

  const simpanSemua = () =>
    edit.save((id, patch) => {
      const row = shown.find((r) => r.id === id);
      if (!row) return Promise.resolve();
      const kode = patch.prefix ?? row.prefix ?? "";
      if (kode && kode.length !== 3) return Promise.reject(new Error("Prefix harus 3 huruf."));
      return rename(id, (patch.name ?? row.name).trim(), kode || undefined).then(() => undefined);
    }, reload);

  const hapus = async (row: ItemLookup) => {
    if (!(await confirmAction({ title: `Hapus ${singular.toLowerCase()} "${row.name}"?`, confirmLabel: "Hapus", destructive: true }))) return;
    setActionError("");
    try {
      await remove(row.id);
      reload();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : `Gagal menghapus ${singular.toLowerCase()}.`);
    }
  };

  const detailIndex = detailId === null ? -1 : shown.findIndex((r) => r.id === detailId);
  const detail = detailIndex >= 0 ? shown[detailIndex] : null;
  const nameInput = "w-full min-w-48 border border-gray-200 rounded-lg py-1.5 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary";

  const columns: Column<ItemLookup>[] = [
    { key: "no", label: "No", width: "56px", className: "text-gray-500", render: (r) => (page - 1) * pageSize + shown.indexOf(r) + 1 },
    {
      key: "name",
      label: singular,
      width: "240px",
      sortKey: "name",
      render: (r) => edit.editing ? (
        <div>
          <input
            aria-label={`Nama ${r.name}`}
            value={edit.value(r.id, "name", r.name)}
            maxLength={maxLength}
            onChange={(e) => edit.set(r.id, "name", e.target.value, r.name)}
            className={nameInput}
          />
          {edit.errors[r.id] && <p className="mt-1 text-xs text-red-600">{edit.errors[r.id]}</p>}
        </div>
      ) : (
        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border bg-indigo-50 text-indigo-700 border-indigo-200/50">
          {r.name}
        </span>
      ),
    },
    ...(withPrefix ? [{
      key: "prefix",
      label: "Prefix",
      render: (r: ItemLookup) => edit.editing ? (
        <input
          aria-label={`Prefix ${r.name}`}
          value={edit.value(r.id, "prefix", r.prefix ?? "")}
          maxLength={3}
          onChange={(e) => edit.set(r.id, "prefix", toPrefix(e.target.value), r.prefix ?? "")}
          className="w-24 border border-gray-200 rounded-lg py-1.5 px-3 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary"
        />
      ) : (
        <span className="font-mono text-sm text-gray-700">{r.prefix ?? "-"}</span>
      ),
    }] : []),
    { key: "itemCount", label: "Jumlah Barang", sortKey: "itemCount", align: "right", className: "font-medium", render: (r) => r.itemCount ?? "-" },
  ];

  return (
    <div className="-m-4 md:-m-6 flex flex-col animate-in fade-in duration-500">
      <PageTitle title={title} description={`Daftar ${singular.toLowerCase()} yang bisa dipilih pada data barang.`} />

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-6 py-3">
        <div className="relative w-64 lg:w-72">
          <input
            type="text"
            value={search}
            maxLength={maxLength}
            onChange={(e) => leaveRows(() => { setSearch(e.target.value); setPage(1); })}
            placeholder={`Cari ${singular.toLowerCase()}...`}
            className="h-9 w-full rounded-lg border border-gray-200 bg-white pl-3 pr-9 text-sm text-gray-700 placeholder-gray-400 transition-all focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
            <Search className="h-4 w-4 text-gray-400" />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-600">
            {data?.total ?? 0} {singular.toLowerCase()}
          </span>
          {canUpdate && <EditModeBar editing={edit.editing} dirty={edit.dirty} saving={edit.saving} onToggle={edit.toggle} onSave={simpanSemua} onCancel={edit.cancel} />}
          {canCreate && (
            <Button onClick={() => setOpen(true)} className="h-9 font-semibold">
              <Plus className="w-4 h-4" strokeWidth={2.5} />
              Tambah {singular}
            </Button>
          )}
        </div>
      </div>

      {actionError && <div className="mx-6 mt-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg">{actionError}</div>}

      <ScrollableTable ariaLabel={`Tabel ${singular.toLowerCase()}`} reserve={80}>
        <DataTable<ItemLookup>
          stickyHeader
          columns={columns}
          rows={error ? [] : shown}
          rowKey={(r) => r.id}
          sort={sort}
          onSort={(by) => leaveRows(() => { toggle(by); setPage(1); })}
          pinLeft={2}
          loading={loading}
          empty={error ? <span className="text-red-500">{error}</span> : `Belum ada ${singular.toLowerCase()}.`}
          // Mode edit memakai kolom isian; klik baris membuka panel hanya di luar mode edit.
          onRowClick={edit.editing ? undefined : (r) => setDetailId(r.id)}
          rowClassName={(r) => edit.isDirty(r.id) ? "bg-amber-50 [--pin-bg:#fffbeb]" : r.id === detailId ? "bg-primary-tint [--pin-bg:var(--primary-tint)] shadow-[inset_3px_0_0_var(--primary)]" : undefined}
        />
      </ScrollableTable>
      <Pagination page={page} pageSize={pageSize} total={data?.total ?? 0} onPageChange={(p) => leaveRows(() => setPage(p))} />

      {detail && (
        <DetailSheet
          open
          onOpenChange={(o) => { if (!o) setDetailId(null); }}
          title={detail.name}
          subtitle={singular}
          position={{ index: detailIndex, total: shown.length }}
          onPrev={detailIndex > 0 ? () => setDetailId(shown[detailIndex - 1].id) : undefined}
          onNext={detailIndex < shown.length - 1 ? () => setDetailId(shown[detailIndex + 1].id) : undefined}
          footer={canDelete ? (
            <div className="flex justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={`Hapus ${detail.name}`}
                onClick={() => { setDetailId(null); void hapus(detail); }}
                className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Hapus {singular.toLowerCase()}
              </Button>
            </div>
          ) : undefined}
        >
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3">
            <div className="flex flex-col"><dt className="text-gray-500">{singular}</dt><dd className="font-semibold text-gray-900 break-words">{detail.name}</dd></div>
            {withPrefix && <div className="flex flex-col"><dt className="text-gray-500">Prefix</dt><dd className="font-mono font-semibold text-gray-900">{detail.prefix ?? "-"}</dd></div>}
            <div className="flex flex-col"><dt className="text-gray-500">Jumlah barang</dt><dd className="font-semibold text-gray-900">{detail.itemCount ?? "-"}</dd></div>
          </dl>
        </DetailSheet>
      )}

      {open && (
        <Modal
          title={`Tambah ${singular.toLowerCase()}`}
          onClose={close}
          footer={
            <>
              <Button variant="outline" type="button" onClick={close}>Batal</Button>
              <Button type="submit" form="lookup-form" disabled={saving}>
                {saving ? "Menyimpan..." : "Simpan"}
              </Button>
            </>
          }
        >
          <form id="lookup-form" noValidate onSubmit={(e) => { e.preventDefault(); save(); }}>
           <fieldset disabled={saving} className="min-w-0 border-0 p-0 m-0 space-y-4">
            <div>
            <label htmlFor="lookup-name" className={LABEL}>Nama {singular}</label>
            <input
              id="lookup-name"
              type="text"
              value={name}
              maxLength={maxLength}
              autoFocus
              onChange={(e) => setName(e.target.value)}
              placeholder={`Contoh: ${example}`}
              className={INPUT}
            />
            </div>
            {withPrefix && (
              <div>
                <label htmlFor="lookup-prefix" className={LABEL}>
                  Prefix <span className="text-gray-400">(opsional, 3 huruf)</span>
                </label>
                <input
                  id="lookup-prefix"
                  type="text"
                  value={prefix}
                  maxLength={3}
                  onChange={(e) => setPrefix(toPrefix(e.target.value))}
                  placeholder={toPrefix(name)}
                  className={`${INPUT} font-mono`}
                />
              </div>
            )}
            {formError && <div role="alert" className={FORM_ERROR}>{formError}</div>}
           </fieldset>
          </form>
        </Modal>
      )}
    </div>
  );
}
