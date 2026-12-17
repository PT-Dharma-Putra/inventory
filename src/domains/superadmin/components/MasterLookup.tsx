"use client";

import { TABLE, THEAD, TH, TD, TD_EMPTY, CELL_NUMBER } from "@/shared/components/table-styles";
import { Button } from "@/components/ui/button";
import React, { useState } from "react";
import { Plus, Search, Trash, Trash2 } from "lucide-react";
import type { ItemLookup } from "@/domains/inventory/api";
import type { ListParams, PaginatedResult, SortParams } from "@/domains/inventory/types";
import { useClampPage } from '@/shared/lib/use-page';
import Modal from "@/shared/components/Modal";
import { confirmAction } from "@/shared/components/ConfirmHost";
import Pagination from "@/shared/components/Pagination";
import { useCan } from "@/domains/auth/user-context";
import { ApiError } from "@/shared/lib/api-client";
import { useApiData } from "@/shared/lib/use-api-data";
import SortableTh, { useSort } from "@/shared/components/SortableTh";
import EditModeBar, { useBatchEdit } from "@/shared/components/EditModeBar";

export type LookupConfig = {
  title: string; // "KATEGORI BARANG"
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
  const [name, setName] = useState("");
  const [prefix, setPrefix] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [actionError, setActionError] = useState("");

  const shown = data?.rows ?? [];
  const cols = 3 + (withPrefix ? 1 : 0) + (canDelete ? 1 : 0);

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

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div>
        <h1 className="text-xl font-bold text-gray-800 tracking-tight uppercase">{title}</h1>
        <p className="text-sm text-gray-500">Daftar {singular.toLowerCase()} yang bisa dipilih pada data barang.</p>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-4 border-b border-gray-100 flex items-center justify-between gap-4">
          <div className="relative w-64 lg:w-72">
            <input
              type="text"
              value={search}
              maxLength={maxLength}
              onChange={(e) => leaveRows(() => { setSearch(e.target.value); setPage(1); })}
              placeholder={`Cari ${singular.toLowerCase()}...`}
              className="w-full border border-gray-200 rounded-full py-2.5 pl-5 pr-10 shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary text-sm text-gray-700 placeholder-gray-400 transition-all"
            />
            <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none">
              <Search className="h-4 w-4 text-gray-400" strokeWidth={2.5} />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-600">
              {data?.total ?? 0} {singular.toLowerCase()}
            </span>
            {canUpdate && <EditModeBar editing={edit.editing} dirty={edit.dirty} saving={edit.saving} onToggle={edit.toggle} onSave={simpanSemua} onCancel={edit.cancel} />}
            {canCreate && (
              <Button onClick={() => setOpen(true)} className="font-semibold">
                <Plus className="w-4 h-4" strokeWidth={2.5} />
                Tambah {singular}
              </Button>
            )}
          </div>
        </div>

        {actionError && <div className="mx-5 mt-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg">{actionError}</div>}

        <div className="overflow-x-auto">
          <table className={TABLE}>
            <thead className={THEAD}>
              <tr>
                <th className={`${TH} w-16`}>No</th>
                <SortableTh className={TH} label={singular} sortKey="name" sort={sort} onSort={(by) => leaveRows(() => { toggle(by); setPage(1); })} />
                {withPrefix && <th className={TH}>Prefix</th>}
                <SortableTh className={TH} label="Jumlah Barang" sortKey="itemCount" sort={sort} onSort={(by) => leaveRows(() => { toggle(by); setPage(1); })} align="right" />
                {canDelete && <th className={`${TH} text-right`}>Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={cols} className={TD_EMPTY}>Memuat data...</td></tr>}
              {!loading && error && <tr><td colSpan={cols} className={`${TD_EMPTY} text-red-500`}>{error}</td></tr>}
              {!loading && !error && shown.length === 0 && (
                <tr><td colSpan={cols} className={TD_EMPTY}>Belum ada {singular.toLowerCase()}.</td></tr>
              )}
              {!loading && !error && shown.map((r, i) => (
                <tr key={r.id} className={`${edit.isDirty(r.id) ? "bg-amber-50" : i % 2 ? "bg-gray-50" : "bg-white"} hover:bg-primary-tint `}>
                  <td className={`${TD} text-gray-500`}>{(page - 1) * pageSize + i + 1}</td>
                  <td className={TD}>
                    {edit.editing ? (
                      <div>
                        <input
                          aria-label={`Nama ${r.name}`}
                          value={edit.value(r.id, "name", r.name)}
                          maxLength={maxLength}
                          onChange={(e) => edit.set(r.id, "name", e.target.value, r.name)}
                          className="w-full min-w-48 border border-gray-200 rounded-lg py-1.5 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary"
                        />
                        {edit.errors[r.id] && <p className="mt-1 text-xs text-red-600">{edit.errors[r.id]}</p>}
                      </div>
                    ) : (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border bg-indigo-50 text-indigo-700 border-indigo-200/50">
                        {r.name}
                      </span>
                    )}
                  </td>
                  {withPrefix && (
                    <td className={TD}>
                      {edit.editing ? (
                        <input
                          aria-label={`Prefix ${r.name}`}
                          value={edit.value(r.id, "prefix", r.prefix ?? "")}
                          maxLength={3}
                          onChange={(e) => edit.set(r.id, "prefix", toPrefix(e.target.value), r.prefix ?? "")}
                          className="w-24 border border-gray-200 rounded-lg py-1.5 px-3 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary"
                        />
                      ) : (
                        <span className="font-mono text-sm text-gray-700">{r.prefix ?? "-"}</span>
                      )}
                    </td>
                  )}
                  <td className={`${TD} ${CELL_NUMBER} font-medium`}>{r.itemCount ?? "-"}</td>
                  {canDelete && (
                    <td className={`${TD} text-right`}>
                      <button onClick={() => hapus(r)} aria-label={`Hapus ${r.name}`} className="px-3 py-1 bg-red-50 text-red-600 font-bold rounded-lg text-xs hover:bg-red-100 transition-all border border-red-100">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination page={page} pageSize={pageSize} total={data?.total ?? 0} onPageChange={(p) => leaveRows(() => setPage(p))} />
      </div>

      {open && (
        <Modal
          title={`TAMBAH ${singular.toUpperCase()}`}
          onClose={close}
          footer={
            <>
              <Button variant="outline" type="button" onClick={close} className="font-medium">Batal</Button>
              <Button type="button" onClick={save} disabled={saving} className="font-semibold">
                {saving ? "Menyimpan..." : "Simpan"}
              </Button>
            </>
          }
        >
            <label htmlFor="lookup-name" className="block text-sm font-semibold text-gray-700 mb-2">Nama {singular}</label>
            <input
              id="lookup-name"
              type="text"
              value={name}
              maxLength={maxLength}
              autoFocus
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && save()}
              placeholder={`Contoh: ${example}`}
              className="w-full border border-gray-200 rounded-xl py-2.5 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            />
            {withPrefix && (
              <>
                <label htmlFor="lookup-prefix" className="block text-sm font-semibold text-gray-700 mb-2 mt-5">
                  Prefix <span className="font-normal text-gray-400">(opsional, 3 huruf)</span>
                </label>
                <input
                  id="lookup-prefix"
                  type="text"
                  value={prefix}
                  maxLength={3}
                  onChange={(e) => setPrefix(toPrefix(e.target.value))}
                  placeholder={toPrefix(name)}
                  className="w-full border border-gray-200 rounded-xl py-2.5 px-4 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </>
            )}
            {formError && <div className="mt-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg">{formError}</div>}
        </Modal>
      )}
    </div>
  );
}
