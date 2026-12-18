"use client";

import { Button } from "@/components/ui/button";
import { useState, type FormEvent } from "react";
import { useUnsavedChanges } from "@/shared/hooks/useUnsavedChanges";
import { KeyRound, ShieldCheck, Trash2 } from "lucide-react";
import { createRole, deleteRole, listDomains, listPermissions, listRoles, updateRole, updateRolePermissions } from "@/domains/superadmin/api";
import type { Permission, Role } from "@/domains/superadmin/types";
import { ApiError } from "@/shared/lib/api-client";
import { useApiData } from "@/shared/lib/use-api-data";
import { useCan } from "@/domains/auth/user-context";
import { permissionLabel, resourceLabel } from "@/domains/superadmin/permission-label";
import SelectField from '@/shared/components/SelectField';
import { INPUT, LABEL } from '@/shared/components/form-styles';
import { confirmAction } from '@/shared/components/ConfirmHost';
import PageTitle from '@/shared/components/PageTitle';

const sortIds = (ids: number[]) => [...ids].sort((a, b) => a - b);

// Select values are strings; "" stands for "Tanpa divisi" (domainId null).
const toDomainValue = (domainId: number | null) => (domainId === null ? "" : String(domainId));
const fromDomainValue = (value: string) => (value === "" ? null : Number(value));


export default function RolesPage() {
  const { data: rolesData, loading: rolesLoading, error: rolesError, reload: reloadRoles } = useApiData(
    listRoles,
    "roles",
    "Gagal memuat daftar role.",
  );
  const { data: permData, loading: permLoading, error: permError } = useApiData(
    listPermissions,
    "permissions",
    "Gagal memuat daftar permission.",
  );
  const { data: domainData, error: domainsError } = useApiData(
    listDomains,
    "domains",
    "Gagal memuat daftar divisi.",
  );
  const roles = rolesData ?? [];
  const permissions = permData ?? [];
  const domains = domainData ?? [];
  const canCreate = useCan("role.create");
  const canUpdate = useCan("role.create");

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [draft, setDraft] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState("");

  const [newName, setNewName] = useState("");
  const [newDomain, setNewDomain] = useState("");
  const [creating, setCreating] = useState(false);

  const [editName, setEditName] = useState("");
  const [editDomain, setEditDomain] = useState("");
  const [savingRole, setSavingRole] = useState(false);

  const selected = roles.find((r) => r.id === selectedId);
  const locked = !selected || selected.isSuperadmin;
  const dirty = !!selected && !selected.isSuperadmin && sortIds(draft).join() !== sortIds(selected.permissionIds).join();
  const roleDirty = !!selected && !selected.isSuperadmin &&
    (editName.trim() !== selected.name || editDomain !== toDomainValue(selected.domainId));
  useUnsavedChanges(dirty || roleDirty || !!newName.trim());
  const domainOptions = [{ value: "", label: "Tanpa divisi" }, ...domains.map((d) => ({ value: String(d.id), label: d.name }))];
  const loadError = actionError || rolesError || permError || domainsError;

  // Grouped by resource; both levels sorted by their Indonesian labels.
  const groups = [...permissions]
    .sort((a, b) => resourceLabel(a.resource).localeCompare(resourceLabel(b.resource)) || permissionLabel(a).localeCompare(permissionLabel(b)))
    .reduce<Record<string, Permission[]>>((acc, p) => {
      (acc[p.resource] ??= []).push(p);
      return acc;
    }, {});

  const domainName = (domainId: number | null) =>
    domainId === null ? "Tanpa divisi" : domains.find((d) => d.id === domainId)?.name ?? "";

  const selectRole = (role: Role) => {
    setSelectedId(role.id);
    setDraft(role.permissionIds);
    setEditName(role.name);
    setEditDomain(toDomainValue(role.domainId));
    setActionError("");
  };

  const togglePermission = (id: number) =>
    setDraft((d) => (d.includes(id) ? d.filter((x) => x !== id) : [...d, id]));

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    setActionError("");
    try {
      await updateRolePermissions(selected.id, sortIds(draft));
      reloadRoles();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Gagal menyimpan permission role.");
    } finally {
      setSaving(false);
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    const name = newName.trim();
    if (!name) {
      setActionError("Nama role wajib diisi.");
      return;
    }
    setCreating(true);
    setActionError("");
    try {
      await createRole({ name, domainId: fromDomainValue(newDomain), isSuperadmin: false });
      setNewName("");
      setNewDomain("");
      reloadRoles();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Gagal menambah role.");
    } finally {
      setCreating(false);
    }
  };

  const handleUpdateRole = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected || selected.isSuperadmin) return;
    const name = editName.trim();
    if (!name) {
      setActionError("Nama role wajib diisi.");
      return;
    }
    setSavingRole(true);
    setActionError("");
    try {
      await updateRole(selected.id, { name, domainId: fromDomainValue(editDomain) });
      reloadRoles();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Gagal menyimpan role.");
    } finally {
      setSavingRole(false);
    }
  };

  const handleDelete = async () => {
    if (!selected || !(await confirmAction({ title: `Hapus role ${selected.name}?`, confirmLabel: 'Hapus', destructive: true }))) return;
    setActionError("");
    try {
      await deleteRole(selected.id);
      setSelectedId(null);
      reloadRoles();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Gagal menghapus role.");
    }
  };

  return (
    <div className="list-card animate-in fade-in duration-500">
      <PageTitle title="Kelola role" description="Atur permission yang dimiliki tiap role." />

      {loadError && (
        <div className="mx-4 mb-4 p-3 bg-red-50 border border-red-100 text-red-600 text-sm rounded-lg">{loadError}</div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 border-t border-gray-100">
        {/* Role list */}
        <div className="border-b md:border-b-0 md:border-r border-gray-100 px-4 py-4 space-y-1 h-fit">
          {rolesLoading && roles.length === 0 && <p className="px-3 py-6 text-center text-sm text-gray-400">Memuat data...</p>}
          {!rolesLoading && roles.length === 0 && <p className="px-3 py-6 text-center text-sm text-gray-400">Belum ada role.</p>}
          {roles.map((role) => (
            <div key={role.id}>
              <button
                type="button"
                onClick={() => selectRole(role)}
                className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm text-left transition-colors ${
                  role.id === selectedId ? "bg-blue-50 text-blue-600 font-bold" : "text-gray-600 hover:bg-gray-50"
                }`}
              >
                {role.isSuperadmin ? <ShieldCheck className="w-4 h-4" /> : <KeyRound className="w-4 h-4" />}
                {role.name}
              </button>
              {!role.isSuperadmin && <p className="px-3 pl-9 pb-1 text-xs text-gray-400">{domainName(role.domainId)}</p>}
            </div>
          ))}

          {canCreate && (
            <form aria-label="Tambah role" onSubmit={handleCreate} noValidate className="pt-4 mt-3 border-t border-gray-100">
              <fieldset disabled={creating} className="min-w-0 border-0 p-0 m-0 space-y-3">
              <h3 className="text-sm font-medium text-gray-700">Tambah role</h3>
              <div>
                <label htmlFor="role-new-name" className={LABEL}>Nama role</label>
                <input
                  id="role-new-name"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  disabled={creating}
                  className={INPUT}
                />
              </div>
              <div>
                <span className={LABEL}>Divisi</span>
                <SelectField
                  aria-label="Divisi role baru"
                  className="w-full h-10"
                  value={newDomain}
                  onValueChange={setNewDomain}
                  options={domainOptions}
                />
              </div>
              <Button
                type="submit"
                disabled={creating}
                className="w-full">
                {creating ? "Menambah..." : "Tambah"}
              </Button>
              </fieldset>
            </form>
          )}
        </div>

        {/* Permission panel */}
        <div className="md:col-span-2 px-4 py-4">
          {!selected && (
            <p className="py-12 text-center text-sm text-gray-400">Pilih role di sebelah kiri untuk melihat permission-nya.</p>
          )}

          {selected && (
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-gray-800 capitalize">{selected.name}</h2>
                  {selected.isSuperadmin && (
                    <p className="text-xs text-gray-500 mt-1">Role superadmin memiliki semua akses dan tidak bisa diubah.</p>
                  )}
                </div>
                {!selected.isSuperadmin && (
                  <Button variant="ghost"
                    type="button"
                    onClick={handleDelete}
                    className="font-bold text-red-600 hover:bg-red-50 hover:text-red-600">
                    <Trash2 className="w-4 h-4" />
                    Hapus Role
                  </Button>
                )}
              </div>

              {!selected.isSuperadmin && canUpdate && (
                <form aria-label="Edit role" onSubmit={handleUpdateRole} noValidate>
                  <fieldset disabled={savingRole} className="min-w-0 border-0 p-0 m-0 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 items-end">
                  <div>
                    <label htmlFor="role-edit-name" className={LABEL}>Nama role</label>
                    <input
                      id="role-edit-name"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      disabled={savingRole}
                      className={INPUT}
                    />
                  </div>
                  <div>
                    <span className={LABEL}>Divisi</span>
                    <SelectField
                      aria-label="Divisi"
                      className="w-full h-10"
                      value={editDomain}
                      onValueChange={setEditDomain}
                      options={domainOptions}
                    />
                  </div>
                  <div className="sm:col-span-2 flex justify-end">
                    <Button
                      type="submit"
                      disabled={!roleDirty || savingRole}
                     >
                      {savingRole ? "Menyimpan..." : "Simpan Role"}
                    </Button>
                  </div>
                  </fieldset>
                </form>
              )}

              {permLoading && <p className="text-sm text-gray-400">Memuat permission...</p>}
              {!permLoading && permissions.length === 0 && <p className="text-sm text-gray-400">Belum ada permission.</p>}

              {!permLoading && Object.entries(groups).map(([resource, perms]) => (
                <div key={resource}>
                  <h3 className="text-sm font-medium text-gray-700 mb-2">{resourceLabel(resource)}</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {perms.map((p) => (
                      <label key={p.id} title={p.code} className="flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-100 text-sm text-gray-700">
                        <input
                          type="checkbox"
                          checked={draft.includes(p.id)}
                          disabled={locked || saving}
                          onChange={() => togglePermission(p.id)}
                          className="w-4 h-4 accent-primary"
                        />
                        <span>{permissionLabel(p)}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}

              {!selected.isSuperadmin && (
                <div className="pt-4 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs text-gray-500">
                    Simpan mengganti seluruh daftar permission role ini. Perubahan berlaku setelah user refresh sesi berikutnya.
                  </p>
                  <Button
                    type="button"
                    onClick={handleSave}
                    disabled={!dirty || saving}
                   >
                    {saving ? "Menyimpan..." : "Simpan"}
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
