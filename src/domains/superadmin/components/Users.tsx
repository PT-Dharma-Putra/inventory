"use client";

import { useSavedRow } from "@/shared/hooks/useSavedRow";
import { useUrlFilter } from '@/shared/hooks/useUrlFilter';
import { Button } from "@/components/ui/button";
import { usePageSize } from '@/shared/lib/use-page-size';
import React, { useState, useEffect } from "react";
import {
  Users, UserPlus, ShieldCheck,
  UserCog, Package, ShoppingCart, Wallet,
  RotateCcw
} from "lucide-react";
import {
  createPosition, createRole, createUser, deleteUser,
  listDomains, listPositions, listRoles, listUsers, reactivateUser, updateUser,
} from "@/domains/superadmin/api";
import type { Domain, Position, Role, UserAccount } from "@/domains/superadmin/types";
import { ApiError } from "@/shared/lib/api-client";
import FormModal from "@/shared/components/FormModal";
import Modal from "@/shared/components/Modal";
import SelectField from "@/shared/components/SelectField";
import { FIELD_ERROR, FORM_ERROR, FORM_FOOTER, INPUT, LABEL } from "@/shared/components/form-styles";
import { confirmAction } from "@/shared/components/ConfirmHost";
import { useApiData } from "@/shared/lib/use-api-data";
import { useCan } from "@/domains/auth/user-context";
import { useClampPage } from "@/shared/lib/use-page";
import Pagination from "@/shared/components/Pagination";
import { useSort } from "@/shared/components/SortableTh";
import DataTable from "@/shared/components/DataTable";
import ListToolbar from "@/shared/components/ListToolbar";
import ScrollableTable from "@/shared/components/ScrollableTable";
import DetailSheet from "@/shared/components/DetailSheet";
import { useDetailParam } from "@/shared/hooks/useDetailParam";
import { formatDateTime } from "@/shared/lib/format-date";
import { lastActiveTitle, relativeTime } from '@/shared/lib/relative-time';
import PageTitle from '@/shared/components/PageTitle';
import YesNoFilter from '@/shared/components/YesNoFilter';


const emptyForm = {
  username: "",
  email: "",
  password: "",
  roleId: "",
  fullName: "",
  position: "",
  department: "",
  phone: "",
};

type BagianOption = {
  key: string;
  label: string;
  roleIds: number[];
};

// Accounts from before the identity fields were required may miss any of them.
const isIdentityIncomplete = (user: UserAccount) =>
  !user.fullName?.trim() || !user.position?.trim() || !user.department?.trim();

const DELETE_NOTE = "User tidak bisa login lagi dan disembunyikan dari daftar. Riwayat approval dan transaksinya tetap tersimpan. Username dan email bisa dipakai akun baru.";

export default function UserManagementPage() {
  const pageSize = usePageSize();
  const canCreate = useCan("user.create");
  const canUpdate = useCan("user.update");
  const canDelete = useCan("user.delete");
  const canCreateRole = useCan("role.create");
  const [roles, setRoles] = useState<Role[]>([]);
  // Jabatan master, one list per role. A role change narrows this list.
  const [positions, setPositions] = useState<Position[]>([]);
  const [domains, setDomains] = useState<Domain[]>([]);
  const [actionError, setActionError] = useState("");
  const [showModal, setShowModal] = useState(false);
  const { detailNo: detailId, show: setDetailId } = useDetailParam();
  const [searchTerm, setSearchTerm] = useState("");
  // ?identity=incomplete (tautan dari dashboard Superadmin) langsung menyaring akun yang identitasnya belum lengkap.
  const [identityParam, setIdentityParam] = useUrlFilter<'incomplete'>('identity', ['incomplete']);
  const onlyIncomplete = identityParam === 'incomplete';
  const setOnlyIncomplete = (on: boolean) => setIdentityParam(on ? 'incomplete' : '');
  const [showDeleted, setShowDeleted] = useState(false);
  // Pulihkan dialog, opened when the originals were taken by another account (409).
  const [restoring, setRestoring] = useState<UserAccount | null>(null);
  const [restoreForm, setRestoreForm] = useState({ username: "", email: "" });
  const [restoreError, setRestoreError] = useState("");
  const [savingRestore, setSavingRestore] = useState(false);

  const [formData, setFormData] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Quick forms for adding a role or jabatan without leaving the user modal.
  const [showRoleForm, setShowRoleForm] = useState(false);
  const [newRoleName, setNewRoleName] = useState("");
  const [newRoleDomainId, setNewRoleDomainId] = useState("");
  const [showPositionForm, setShowPositionForm] = useState(false);
  const [newPositionName, setNewPositionName] = useState("");
  const [quickError, setQuickError] = useState("");
  const [savingQuick, setSavingQuick] = useState(false);

  const [page, setPage] = useState(1);
  const { sort, toggle, params: sortParams } = useSort();
  const handleSort = (by: string) => { toggle(by); setPage(1); };
  const saved = useSavedRow();
  const { data: loaded, loading, error: fetchError, reload } = useApiData(
    () => listUsers({
      search: searchTerm || undefined,
      page,
      pageSize,
      status: showDeleted ? "all" : undefined,
      identity: onlyIncomplete ? "incomplete" : undefined,
      ...sortParams,
    }),
    `${searchTerm}|${JSON.stringify(sortParams)}|${page}|${showDeleted}|${onlyIncomplete}`,
    "Gagal memuat data user.",
  );
  const users = loaded?.rows ?? [];
  useClampPage(page, loaded?.total ?? 0, 20, setPage);
  const loadError = actionError || fetchError;

  useEffect(() => {
    listRoles().then(setRoles).catch(() => { });
    listPositions().then(setPositions).catch(() => { });
    listDomains().then(setDomains).catch(() => { });
  }, []);

  const domainLabel = (domainId: number | null) => {
    if (domainId === null) return null;
    const domain = domains.find((d) => d.id === domainId);
    if (!domain) return null;
    return domain.code === "inventory" ? "Gudang" : domain.name;
  };

  const bagianLabelForRole = (role: Role) =>
    role.isSuperadmin ? "Superadmin" : (domainLabel(role.domainId) ?? role.name);

  // The stored value stays "Koor"; the form only shows the longer label.
  const positionLabel = (name: string) => (name === "Koor" ? "Koordinator" : name);

  // Jabatan is shown and saved as a short label ("Koor", "Staf"). The master may
  // still hold the old full names ("Koor PPIC"), so strip the bagian name.
  const shortPositionName = (name: string, bagian?: BagianOption) => {
    if (!bagian) return name;
    const domainId = bagian.key.startsWith("domain:") ? Number(bagian.key.slice(7)) : null;
    const domain = domains.find((d) => d.id === domainId);
    const aliases = [bagian.label, domain?.name, domain?.code].filter(
      (value): value is string => Boolean(value),
    );
    for (const alias of aliases) {
      const suffix = ` ${alias}`;
      if (name.toLowerCase().endsWith(suffix.toLowerCase())) return name.slice(0, -suffix.length);
      const prefix = `${alias} `;
      if (name.toLowerCase().startsWith(prefix.toLowerCase())) return name.slice(prefix.length);
    }
    return name;
  };

  const positionNamesForBagian = (bagian?: BagianOption) =>
    Array.from(new Set(
      positions
        .filter((p) => bagian?.roleIds.includes(p.roleId))
        .map((p) => shortPositionName(p.name, bagian)),
    ));

  const roleForPosition = (value: string, bagian?: BagianOption) => {
    if (!bagian) return undefined;
    const candidates = positions.filter(
      (p) => bagian.roleIds.includes(p.roleId) && shortPositionName(p.name, bagian) === value,
    );
    // Koor/Staf map to the role that starts with that label inside the bagian,
    // so Staf PPIC maps to the Staf role even though both roles list the jabatan.
    return candidates.find((p) =>
      roles.find((r) => r.id === p.roleId)?.name.toLowerCase().startsWith(value.toLowerCase()),
    ) ?? candidates[0];
  };

  // Bagian = divisi/role group. Koor and Staf roles of the same divisi share one
  // option, so the form only shows Superadmin, Gudang, PPIC and Purchasing.
  const bagianOptions: BagianOption[] = [];
  for (const role of roles) {
    const key = role.isSuperadmin
      ? "superadmin"
      : role.domainId === null
        ? `role:${role.id}`
        : `domain:${role.domainId}`;
    const existing = bagianOptions.find((option) => option.key === key);
    if (existing) existing.roleIds.push(role.id);
    else bagianOptions.push({ key, label: bagianLabelForRole(role), roleIds: [role.id] });
  }

  // Kolom wajib yang kosong saat Simpan ditekan: ditandai sampai terisi.
  const [missing, setMissing] = useState<string[]>([]);
  const bad = (key: string, empty: boolean) => missing.includes(key) && empty;

  const handleMulaiTambah = () => {
    setMissing([]);
    setEditingId(null);
    setFormData(emptyForm);
    setError("");
    setQuickError("");
    setShowRoleForm(false);
    setNewRoleName("");
    setNewRoleDomainId("");
    setShowPositionForm(false);
    setNewPositionName("");
    setShowModal(true);
  };

  const handleEdit = (user: UserAccount) => {
    setMissing([]);
    const role = roles.find((r) => r.id === user.roleId);
    const bagian = bagianOptions.find((option) => option.roleIds.includes(user.roleId));
    setEditingId(user.id);
    setFormData({
      username: user.username,
      email: user.email,
      password: "",
      roleId: String(user.roleId),
      // Old accounts may still miss the identity; the form requires it, so Superadmin fills it in.
      fullName: user.fullName ?? "",
      position: shortPositionName(user.position ?? "", bagian),
      department: role ? bagianLabelForRole(role) : (user.department ?? ""),
      phone: user.phone ?? "",
    });
    setError("");
    setQuickError("");
    setShowRoleForm(false);
    setNewRoleName("");
    setNewRoleDomainId("");
    setShowPositionForm(false);
    setNewPositionName("");
    setShowModal(true);
  };

  const handleDelete = async (user: UserAccount) => {
    if (!(await confirmAction({ title: `Hapus user ${user.username}?`, description: DELETE_NOTE, confirmLabel: "Hapus", destructive: true }))) return;
    try {
      await deleteUser(user.id);
      reload();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Gagal menghapus user.");
    }
  };

  const handleReactivate = async (user: UserAccount) => {
    try {
      await reactivateUser(user.id);
      reload();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setRestoring(user);
        setRestoreForm({ username: "", email: "" });
        setRestoreError(err.message);
        return;
      }
      setActionError(err instanceof ApiError ? err.message : "Gagal memulihkan user.");
    }
  };

  const handleRestoreSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restoring) return;
    const username = restoreForm.username.trim();
    const email = restoreForm.email.trim();
    setSavingRestore(true);
    setRestoreError("");
    try {
      await reactivateUser(restoring.id, {
        ...(username ? { username } : {}),
        ...(email ? { email } : {}),
      });
      setRestoring(null);
      reload();
    } catch (err) {
      setRestoreError(err instanceof ApiError ? err.message : "Gagal memulihkan user.");
    } finally {
      setSavingRestore(false);
    }
  };

  // A jabatan belongs to one bagian, so changing the bagian drops a position
  // that the new bagian does not offer. Legacy positions saved before the
  // master existed can still be kept while editing (they render as an extra option).
  const handleBagianChange = (key: string) => {
    const bagian = bagianOptions.find((option) => option.key === key);
    const currentRoleId = Number(formData.roleId);
    const keepPosition =
      Boolean(bagian) && positionNamesForBagian(bagian).includes(formData.position);
    const positionRole = keepPosition ? roleForPosition(formData.position, bagian) : undefined;
    const roleId =
      positionRole?.roleId ??
      (bagian?.roleIds.includes(currentRoleId) ? currentRoleId : bagian?.roleIds[0]);
    setFormData({
      ...formData,
      roleId: roleId ? String(roleId) : "",
      position: keepPosition ? formData.position : "",
      department: bagian?.label ?? "",
    });
    setQuickError("");
    setShowPositionForm(false);
  };

  const handlePositionChange = (value: string) => {
    const chosen = roleForPosition(value, selectedBagian);
    setFormData({
      ...formData,
      position: value,
      ...(chosen ? { roleId: String(chosen.roleId) } : {}),
    });
  };

  const handleCreateRole = async () => {
    const name = newRoleName.trim();
    if (!name) {
      setQuickError("Isi nama role.");
      return;
    }
    setSavingQuick(true);
    setQuickError("");
    try {
      const created = await createRole({
        name,
        domainId: newRoleDomainId === "" ? null : Number(newRoleDomainId),
        isSuperadmin: false,
      });
      setRoles((prev) => [...prev, created]);
      setFormData((prev) => ({
        ...prev,
        roleId: String(created.id),
        position: "",
        department: created.isSuperadmin
          ? "Superadmin"
          : (domainLabel(created.domainId) ?? created.name),
      }));
      setNewRoleName("");
      setNewRoleDomainId("");
      setShowRoleForm(false);
    } catch (err) {
      setQuickError(err instanceof ApiError ? err.message : "Gagal menambah role.");
    } finally {
      setSavingQuick(false);
    }
  };

  const handleCreatePosition = async () => {
    const name = shortPositionName(newPositionName.trim(), selectedBagian);
    if (!formData.roleId) {
      setQuickError("Pilih bagian terlebih dahulu.");
      return;
    }
    if (!name) {
      setQuickError("Isi nama jabatan.");
      return;
    }
    setSavingQuick(true);
    setQuickError("");
    try {
      const created = await createPosition({ roleId: Number(formData.roleId), name });
      setPositions((prev) => [...prev, created]);
      setFormData((prev) => ({
        ...prev,
        position: shortPositionName(created.name, selectedBagian),
      }));
      setNewPositionName("");
      setShowPositionForm(false);
    } catch (err) {
      setQuickError(err instanceof ApiError ? err.message : "Gagal menambah jabatan.");
    } finally {
      setSavingQuick(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    // Bagian is the role group, so the printed department always follows it.
    const department = selectedBagian?.label ?? formData.department.trim();
    const position = shortPositionName(formData.position.trim(), selectedBagian);

    const kosong = ([
      ['username', 'Username', '#user-username', !formData.username],
      ['email', 'Email', '#user-email', !formData.email],
      ['fullName', 'Nama lengkap', '#user-fullname', !formData.fullName.trim()],
      ['bagian', 'Bagian', '[aria-label="Bagian"]', !formData.roleId || !department],
      ['position', 'Jabatan', '[aria-label="Jabatan"]', !formData.position.trim()],
      ['password', 'Password', '#user-password', !editingId && !formData.password],
    ] as const).filter((field) => field[3]);
    setMissing(kosong.map(([key]) => key));
    if (kosong.length > 0) {
      setError(`Lengkapi: ${kosong.map(([, label]) => label).join(', ')}.`);
      e.currentTarget.querySelector<HTMLElement>(kosong[0][2])?.focus();
      return;
    }

    if (formData.password && formData.password.length < 8) {
      setError("Password minimal 8 karakter.");
      return;
    }

    setSaving(true);
    try {
      let savedId: number | null = editingId;
      if (editingId) {
        await updateUser(editingId, {
          username: formData.username,
          email: formData.email,
          roleId: Number(formData.roleId),
          fullName: formData.fullName.trim(),
          position,
          department,
          phone: formData.phone.trim() || null,
          ...(formData.password ? { password: formData.password } : {}),
        });
      } else {
        savedId = (await createUser({
          username: formData.username,
          email: formData.email,
          password: formData.password,
          roleId: Number(formData.roleId),
          fullName: formData.fullName.trim(),
          position,
          department,
          ...(formData.phone.trim() ? { phone: formData.phone.trim() } : {}),
        })).id;
      }
      reload();
      if (savedId) saved.flash(savedId);
      setShowModal(false);
      setEditingId(null);
      setFormData(emptyForm);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal menyimpan user.");
    } finally {
      setSaving(false);
    }
  };

  const getRoleIcon = (name: string) => {
    switch (name.toLowerCase()) {
      case "superadmin": return <ShieldCheck className="w-4 h-4" />;
      case "ppic": return <UserCog className="w-4 h-4" />;
      case "gudang": return <Package className="w-4 h-4" />;
      case "purchasing": return <ShoppingCart className="w-4 h-4" />;
      case "keuangan":
      case "finance": return <Wallet className="w-4 h-4" />;
      default: return <Users className="w-4 h-4" />;
    }
  };

  const getRoleColor = (name: string) => {
    switch (name.toLowerCase()) {
      case "superadmin": return "bg-blue-100 text-blue-600";
      case "ppic": return "bg-purple-100 text-purple-600";
      case "gudang": return "bg-amber-100 text-amber-700";
      case "purchasing": return "bg-teal-100 text-teal-600";
      case "keuangan":
      case "finance": return "bg-emerald-100 text-emerald-700";
      default: return "bg-gray-100 text-gray-600";
    }
  };

  const selectedRoleId = Number(formData.roleId);
  const selectedBagian = bagianOptions.find((option) => option.roleIds.includes(selectedRoleId));
  // Only the jabatan of the picked bagian: PPIC never offers a gudang jabatan.
  const rolePositions = positions.filter((p) => selectedBagian?.roleIds.includes(p.roleId));
  // Koor and Staf roles in one bagian have the same jabatan list, so show each name once.
  const positionOptions = positionNamesForBagian(selectedBagian);
  // A saved position missing from the master stays pickable while editing.
  const hasLegacyPosition =
    Boolean(formData.position) && !positionOptions.includes(formData.position);

  const detailIndex = detailId === null ? -1 : users.findIndex((u) => u.id === detailId);
  const detail = detailIndex >= 0 ? users[detailIndex] : null;
  const closeThen = (action: (user: UserAccount) => void) => (user: UserAccount) => { setDetailId(null); action(user); };

  return (
    <div className="list-card">
      <PageTitle title="Users"
        actions={canCreate ? (
          <Button onClick={handleMulaiTambah} className="h-9 font-semibold">
            <UserPlus className="w-4 h-4" />
            Tambah
          </Button>
        ) : undefined}
      />

      <ListToolbar tableId="superadmin.users"
        searchValue={searchTerm}
        onSearchChange={(v) => { setSearchTerm(v); setPage(1); }}
        placeholder="Cari nama, email, atau role"
        searchLabel="Cari user"
      >
        <YesNoFilter label="Identitas belum lengkap" pressed={onlyIncomplete} onChange={(v) => { setOnlyIncomplete(v); setPage(1); }} />
        <YesNoFilter label="Terhapus" pressed={showDeleted} onChange={(v) => { setShowDeleted(v); setPage(1); }} />
      </ListToolbar>

      {loadError && (
        <div className="mx-4 mt-4 p-3 bg-red-50 border border-red-100 text-red-600 text-sm rounded-lg">{loadError}</div>
      )}

      {/* Users table */}
      <ScrollableTable tableId="superadmin.users" ariaLabel="Tabel user" reserve={80}>
        <DataTable
          stickyHeader
          pinLeft={1}
          columns={[
            {
              key: "fullName",
              label: "Nama lengkap",
              width: "220px",
              render: (user) => (
                <>
                  <div className="font-medium text-gray-800">{user.fullName?.trim() || '-'}</div>
                  {user.deactivatedAt && (
                    <span className="mt-1 mr-1 inline-block px-2 py-0.5 rounded-md bg-gray-200 text-gray-600 text-xs font-bold">
                      Terhapus
                    </span>
                  )}
                  {isIdentityIncomplete(user) && (
                    <span className="mt-1 inline-block px-2 py-0.5 rounded-md bg-amber-100 text-amber-700 text-xs font-bold">
                      Identitas belum lengkap
                    </span>
                  )}
                </>
              ),
            },
            {
              key: "username",
              label: "Username & Email",
              sortKey: "username",
              width: "280px",
              render: (user) => (
                <div className="flex items-center gap-3">
                  <div className={`w-9 h-9 shrink-0 rounded-full ${getRoleColor(user.roleName)} flex items-center justify-center font-bold text-xs`}>
                    {user.username.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="font-medium text-gray-800">{user.username}</div>
                    <div className="text-xs text-gray-500">{user.email}</div>
                  </div>
                </div>
              ),
            },
            {
              key: "roleName",
              label: "Role",
              sortKey: "roleName",
              width: "160px",
              render: (user) => (
                <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold capitalize ${getRoleColor(user.roleName)}`}>
                  {getRoleIcon(user.roleName)}
                  {user.roleName}
                </div>
              ),
            },
            {
              key: "position",
              label: "Jabatan & Bagian",
              width: "220px",
              render: (user) => (
                <>
                  <div className="text-gray-800 text-xs font-semibold">{user.position ?? '-'}</div>
                  <div className="text-xs text-gray-500">{user.department ?? '-'}</div>
                  {user.phone && <div className="text-xs text-gray-400">{user.phone}</div>}
                </>
              ),
            },
            { key: "lastActiveAt", label: "Terakhir aktif", width: "140px", className: "text-xs text-gray-500", render: (user) => <span title={lastActiveTitle(user.lastActiveAt)}>{relativeTime(user.lastActiveAt)}</span> },
            { key: "createdAt", label: "Dibuat", sortKey: "createdAt", width: "160px", className: "text-xs text-gray-500", render: (user) => formatDateTime(user.createdAt) },
          ]}
          rows={users}
          rowKey={(user) => user.id}
          onRowClick={(user) => setDetailId(user.id)}
          rowClassName={(user) => (saved.rowClass(user.id) ?? (user.id === detailId ? "bg-primary-tint [--pin-bg:var(--primary-tint)] shadow-[inset_3px_0_0_var(--primary)]" : undefined))}
          sort={sort}
          onSort={handleSort}
          loading={loading}
          empty="Tidak ada data user ditemukan."
        />
      </ScrollableTable>
      <Pagination page={page} pageSize={pageSize} total={loaded?.total ?? 0} onPageChange={setPage} />

      {detail && (
        <DetailSheet
          open
          onOpenChange={(open) => { if (!open) setDetailId(null); }}
          title={detail.fullName?.trim() || detail.username}
          subtitle={`${detail.username} · ${detail.email}`}
          position={{ index: detailIndex, total: users.length }}
          onPrev={detailIndex > 0 ? () => setDetailId(users[detailIndex - 1].id) : undefined}
          onNext={detailIndex < users.length - 1 ? () => setDetailId(users[detailIndex + 1].id) : undefined}
          footer={(detail.deactivatedAt ? canUpdate : canUpdate || canDelete) ? (
            <div className="flex flex-wrap items-center justify-end gap-2">
              {detail.deactivatedAt ? (
                <Button type="button" size="sm" onClick={() => closeThen(handleReactivate)(detail)}>
                  <RotateCcw className="w-3.5 h-3.5" /> Pulihkan
                </Button>
              ) : (
                <>
                  {canDelete && (
                    <Button type="button" variant="outline" size="sm" onClick={() => closeThen(handleDelete)(detail)} className="mr-auto border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700">
                      Hapus user
                    </Button>
                  )}
                  {canUpdate && (
                    <Button type="button" size="sm" onClick={() => closeThen(handleEdit)(detail)}>
                      Edit user
                    </Button>
                  )}
                </>
              )}
            </div>
          ) : undefined}
        >
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3">
            {([
              ["Nama lengkap", detail.fullName?.trim() || "-"],
              ["Username", detail.username],
              ["Email", detail.email],
              ["Role", detail.roleName],
              ["Jabatan", detail.position ?? "-"],
              ["Bagian", detail.department ?? "-"],
              ["No. HP", detail.phone ?? "-"],
              ["Dibuat", formatDateTime(detail.createdAt)],
            ] as const).map(([k, v]) => (
              <div key={k} className="flex flex-col">
                <dt className="text-gray-500">{k}</dt>
                <dd className="font-semibold text-gray-900 break-words">{v}</dd>
              </div>
            ))}
          </dl>
          {(detail.deactivatedAt || isIdentityIncomplete(detail)) && (
            <div className="mt-4 flex flex-wrap gap-2">
              {detail.deactivatedAt && <span className="px-2 py-0.5 rounded-md bg-gray-200 text-gray-600 text-xs font-bold">Terhapus</span>}
              {isIdentityIncomplete(detail) && <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-700 text-xs font-bold">Identitas belum lengkap</span>}
            </div>
          )}
        </DetailSheet>
      )}

      {restoring && (
        <Modal title="Pulihkan user" size="sm" onClose={() => setRestoring(null)}>
          <form onSubmit={handleRestoreSubmit} noValidate>
            <fieldset disabled={savingRestore} className="min-w-0 border-0 p-0 m-0 space-y-4">
              <p className="text-sm text-gray-600">
                Username atau email <strong>{restoring.username}</strong> sudah dipakai akun lain. Isi yang baru, lalu pulihkan.
              </p>
              <div>
                <label htmlFor="restore-username" className={LABEL}>Username baru</label>
                <input
                  id="restore-username"
                  type="text"
                  aria-label="Username baru"
                  minLength={3}
                  maxLength={50}
                  placeholder="Kosongkan jika tidak diubah"
                  className={INPUT}
                  value={restoreForm.username}
                  onChange={(e) => setRestoreForm({ ...restoreForm, username: e.target.value.toLowerCase().replace(/\s/g, '') })}
                />
              </div>
              <div>
                <label htmlFor="restore-email" className={LABEL}>Email baru</label>
                <input
                  id="restore-email"
                  type="email"
                  aria-label="Email baru"
                  maxLength={191}
                  placeholder="Kosongkan jika tidak diubah"
                  className={INPUT}
                  value={restoreForm.email}
                  onChange={(e) => setRestoreForm({ ...restoreForm, email: e.target.value })}
                />
              </div>
              {restoreError && <div role="alert" className={FORM_ERROR}>{restoreError}</div>}
              <div className={FORM_FOOTER}>
                <Button type="button" variant="outline" onClick={() => setRestoring(null)}>Batal</Button>
                <Button type="submit">{savingRestore ? "Memulihkan..." : "Pulihkan"}</Button>
              </div>
            </fieldset>
          </form>
        </Modal>
      )}

      {/* Add/Edit Modal */}
      {showModal && (
        <FormModal
          title={editingId ? "Edit user" : "Tambah user baru"}
          size="md"
          dirtyValue={formData}
          onClose={() => setShowModal(false)}
        >{(requestClose) => (
          <form onSubmit={handleSubmit} noValidate>
            <fieldset disabled={saving} className="min-w-0 border-0 p-0 m-0 space-y-4">
              <div>
                <label htmlFor="user-username" className={LABEL}>Username</label>
                <input
                  id="user-username"
                  type="text"
                  required
                  minLength={3}
                  maxLength={50}
                  placeholder="johndoe"
                  className={INPUT}
                  aria-invalid={bad('username', !formData.username)}
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value.toLowerCase().replace(/\s/g, '') })}
                />
                {bad('username', !formData.username) && <p role="alert" className={FIELD_ERROR}>Username wajib diisi.</p>}
              </div>

              <div>
                <label htmlFor="user-email" className={LABEL}>Email</label>
                <input
                  id="user-email"
                  type="email"
                  required
                  maxLength={191}
                  placeholder="john@example.com"
                  className={INPUT}
                  aria-invalid={bad('email', !formData.email)}
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                />
                {bad('email', !formData.email) && <p role="alert" className={FIELD_ERROR}>Email wajib diisi.</p>}
              </div>

              <div>
                <label htmlFor="user-fullname" className={LABEL}>Nama lengkap</label>
                <input
                  id="user-fullname"
                  type="text"
                  required
                  maxLength={150}
                  placeholder="Budi Santoso"
                  className={INPUT}
                  aria-invalid={bad('fullName', !formData.fullName.trim())}
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                />
                {bad('fullName', !formData.fullName.trim()) && <p role="alert" className={FIELD_ERROR}>Nama lengkap wajib diisi.</p>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
                <div className="min-w-0">
                  <span className={LABEL}>Bagian</span>
                  <SelectField
                    aria-label="Bagian"
                    aria-invalid={bad('bagian', !selectedBagian)}
                    className="w-full h-10"
                    placeholder="Pilih bagian"
                    value={selectedBagian?.key ?? ""}
                    onValueChange={handleBagianChange}
                    options={bagianOptions.map((b) => ({ value: b.key, label: b.label }))}
                  />
                  {bad('bagian', !selectedBagian) && <p role="alert" className={FIELD_ERROR}>Bagian wajib dipilih.</p>}
                  {roles.length === 0 && (
                    <p className="mt-1 text-xs text-gray-400">Memuat daftar bagian...</p>
                  )}
                  {canCreateRole && (
                    <div className="mt-2">
                      {!showRoleForm ? (
                        <Button
                          type="button"
                          variant="link"
                          size="xs"
                          aria-label="Tambah role baru"
                          onClick={() => { setShowRoleForm(true); setQuickError(""); }}
                        >
                          + Tambah role baru
                        </Button>
                      ) : (
                        <div className="mt-2 space-y-2 p-3 bg-blue-50/60 border border-blue-100 rounded-lg">
                          <input
                            type="text"
                            aria-label="Nama role baru"
                            maxLength={100}
                            placeholder="Nama role"
                            className={INPUT}
                            value={newRoleName}
                            onChange={(e) => setNewRoleName(e.target.value)}
                          />
                          <SelectField
                            aria-label="Divisi role baru"
                            className="w-full h-10"
                            value={newRoleDomainId}
                            onValueChange={setNewRoleDomainId}
                            options={[{ value: "", label: "Tanpa divisi" }, ...domains.map((d) => ({ value: String(d.id), label: d.name }))]}
                          />
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              type="button"
                              aria-label="Simpan role"
                              onClick={handleCreateRole}
                              disabled={savingQuick}
                            >
                              Simpan role
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              aria-label="Batal"
                              onClick={() => { setShowRoleForm(false); setNewRoleName(""); setNewRoleDomainId(""); setQuickError(""); }}
                            >
                              Batal
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <span className={LABEL}>Jabatan</span>
                  <SelectField
                    aria-label="Jabatan"
                    aria-invalid={bad('position', !formData.position.trim())}
                    className="w-full h-10"
                    placeholder="Pilih jabatan"
                    value={formData.position}
                    onValueChange={handlePositionChange}
                    options={[
                      ...positionOptions.map((name) => ({ value: name, label: positionLabel(name) })),
                      ...(hasLegacyPosition ? [{ value: formData.position, label: `${formData.position} (jabatan lama)` }] : []),
                    ]}
                  />
                  {bad('position', !formData.position.trim()) && <p role="alert" className={FIELD_ERROR}>Jabatan wajib dipilih.</p>}
                  {!selectedBagian && (
                    <p className="mt-1 text-xs text-gray-400">Pilih bagian dulu untuk melihat pilihan jabatan.</p>
                  )}
                  {selectedBagian && rolePositions.length === 0 && !hasLegacyPosition && (
                    <p className="mt-1 text-xs text-gray-400">Belum ada jabatan untuk bagian ini.</p>
                  )}
                  {canCreate && (
                    <div className="mt-2">
                      {!showPositionForm ? (
                        <Button
                          type="button"
                          variant="link"
                          size="xs"
                          aria-label="Tambah jabatan"
                          onClick={() => { setShowPositionForm(true); setQuickError(""); }}
                        >
                          + Tambah jabatan
                        </Button>
                      ) : (
                        <div className="mt-2 space-y-2 p-3 bg-blue-50/60 border border-blue-100 rounded-lg">
                          <input
                            type="text"
                            aria-label="Nama jabatan baru"
                            maxLength={100}
                            placeholder="Nama jabatan"
                            className={INPUT}
                            value={newPositionName}
                            onChange={(e) => setNewPositionName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleCreatePosition();
                              }
                            }}
                          />
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              type="button"
                              aria-label="Simpan jabatan"
                              onClick={handleCreatePosition}
                              disabled={savingQuick}
                            >
                              Simpan jabatan
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              aria-label="Batal"
                              onClick={() => { setShowPositionForm(false); setNewPositionName(""); setQuickError(""); }}
                            >
                              Batal
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="user-phone" className={LABEL}>
                  No. HP <span className="text-gray-400">(opsional)</span>
                </label>
                <input
                  id="user-phone"
                  type="tel"
                  maxLength={30}
                  placeholder="0812-3456-7890"
                  className={INPUT}
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                />
              </div>

              <div>
                <label htmlFor="user-password" className={LABEL}>
                  Password {editingId && <span className="text-gray-400">(kosongkan kalau tidak diubah)</span>}
                </label>
                <input
                  id="user-password"
                  type="password"
                  required={!editingId}
                  minLength={8}
                  maxLength={100}
                  placeholder="Min. 8 karakter"
                  className={INPUT}
                  aria-invalid={bad('password', !formData.password)}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                />
                {bad('password', !formData.password) && <p role="alert" className={FIELD_ERROR}>Password wajib diisi.</p>}
              </div>

              {(quickError || error) && (
                <div role="alert" className={FORM_ERROR}>
                  {quickError && <p>{quickError}</p>}
                  {error && <p>{error}</p>}
                </div>
              )}
              <div className={FORM_FOOTER}>
                <Button type="button" variant="outline" onClick={requestClose}>Batal</Button>
                <Button type="submit">{saving ? "Menyimpan..." : "Simpan akun user"}</Button>
              </div>
            </fieldset>
          </form>
        )}</FormModal>
      )}
    </div>
  );
}
