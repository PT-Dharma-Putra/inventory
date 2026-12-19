"use client";

import { Button } from "@/components/ui/button";
import { useState, type FormEvent } from "react";
import { useDirty, useUnsavedChanges } from "@/shared/hooks/useUnsavedChanges";
import { getCompanyProfile, listUsers, updateCompanyProfile } from "@/domains/superadmin/api";
import type { CompanyProfile } from "@/domains/superadmin/types";
import { ApiError } from "@/shared/lib/api-client";
import { fetchAllPages } from "@/shared/lib/fetch-all";
import { useApiData } from "@/shared/lib/use-api-data";
import SearchableSelect from "@/shared/components/SearchableSelect";
import { FIELD_ERROR, FORM_ERROR, FORM_FOOTER, INPUT, LABEL } from "@/shared/components/form-styles";
import PageTitle from '@/shared/components/PageTitle';


export default function ProfilPerusahaan() {
  const { data: loaded, error: loadError } = useApiData(getCompanyProfile, "superadmin-company-profile", "Gagal memuat profil perusahaan.");
  const { data: users, error: usersError } = useApiData(
    () => fetchAllPages((page, pageSize) => listUsers({ status: "active", page, pageSize })),
    "superadmin-company-profile-users",
    "Gagal memuat daftar user.",
  );
  // Filled after a successful save so the warnings reflect what was stored.
  const [saved, setSaved] = useState<CompanyProfile | null>(null);
  const profile = saved ?? loaded;

  return (
    <div className="space-y-6">
      <PageTitle title="Profil perusahaan" />
      <div>
        {loadError ? (
          <p role="alert" className="text-sm text-red-600">{loadError}</p>
        ) : !profile ? (
          <p role="status" className="text-sm text-gray-500">Memuat profil perusahaan...</p>
        ) : (
          <ProfilForm profile={profile} users={users ?? []} usersError={usersError} onSaved={setSaved} />
        )}
      </div>
    </div>
  );
}

const CARD = "min-w-0 space-y-4 rounded-lg border border-gray-200 bg-white p-4";

function ProfilForm({ profile, users, usersError, onSaved }: {
  profile: CompanyProfile;
  users: { id: number; username: string; fullName: string | null; phone: string | null }[];
  usersError?: string;
  onSaved: (profile: CompanyProfile) => void;
}) {
  const [name, setName] = useState(profile.name);
  const [npwp, setNpwp] = useState(profile.npwp);
  const [address, setAddress] = useState(profile.address);
  const [phone, setPhone] = useState(profile.phone);
  const [directorName, setDirectorName] = useState(profile.directorName);
  const [directorTitle, setDirectorTitle] = useState(profile.directorTitle);
  // A deleted PIC is not offered in the list, so the field starts empty and the user picks again.
  const [poPicUserId, setPoPicUserId] = useState(profile.poPic && !profile.poPic.inactive ? String(profile.poPic.userId) : "");
  const { dirty, markSaved } = useDirty({ name, npwp, address, phone, directorName, directorTitle, poPicUserId });
  useUnsavedChanges(dirty);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [notice, setNotice] = useState("");

  const options = [
    { value: "", label: "Tanpa PIC" },
    ...users.map((user) => ({ value: String(user.id), label: user.fullName || user.username, description: user.phone ?? undefined })),
  ];

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setFieldErrors({});
    setNotice("");
    try {
      const next = await updateCompanyProfile({
        name: name.trim(),
        npwp: npwp.trim(),
        address: address.trim(),
        phone: phone.trim(),
        directorName: directorName.trim(),
        directorTitle: directorTitle.trim(),
        poPicUserId: poPicUserId ? Number(poPicUserId) : null,
      });
      onSaved(next);
      markSaved();
      setNotice("Tersimpan");
    } catch (err) {
      if (err instanceof ApiError && err.errors && !Array.isArray(err.errors)) setFieldErrors(err.errors);
      setError(err instanceof ApiError ? err.message : "Gagal menyimpan profil perusahaan.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate aria-label="Profil perusahaan">
      <fieldset disabled={saving} className="min-w-0 border-0 p-0 m-0">
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
      <section aria-labelledby="profil-perusahaan" className={CARD}>
      <h2 id="profil-perusahaan" className="text-sm font-semibold text-gray-900">Perusahaan</h2>
      {([
        ['name', 'Nama perusahaan', name, setName, 191],
        ['npwp', 'NPWP', npwp, setNpwp, 50],
        ['address', 'Alamat', address, setAddress, 255],
        ['phone', 'Telepon (opsional)', phone, setPhone, 30],
      ] as const).map(([key, label, value, set, max]) => (
        <div key={key}>
          <label htmlFor={`profil-${key}`} className={LABEL}>{label}</label>
          <input id={`profil-${key}`} type="text" maxLength={max} value={value} aria-invalid={!!fieldErrors[key]} onChange={(e) => set(e.target.value)} className={INPUT} />
          {fieldErrors[key]?.[0] && <p role="alert" className={FIELD_ERROR}>{fieldErrors[key][0]}</p>}
        </div>
      ))}
      </section>
      <section aria-labelledby="profil-penandatangan" className={CARD}>
      <h2 id="profil-penandatangan" className="text-sm font-semibold text-gray-900">Penanggung jawab PO</h2>
      <div>
        <label htmlFor="profil-director-name" className={LABEL}>Nama direktur</label>
        <input id="profil-director-name" type="text" maxLength={150} value={directorName} aria-invalid={!!fieldErrors.directorName} onChange={(e) => setDirectorName(e.target.value)} className={INPUT} />
        {fieldErrors.directorName?.[0] && <p role="alert" className={FIELD_ERROR}>{fieldErrors.directorName[0]}</p>}
      </div>
      <div>
        <label htmlFor="profil-director-title" className={LABEL}>Jabatan direktur</label>
        <input id="profil-director-title" type="text" maxLength={100} value={directorTitle} aria-invalid={!!fieldErrors.directorTitle} onChange={(e) => setDirectorTitle(e.target.value)} className={INPUT} />
        {fieldErrors.directorTitle?.[0] && <p role="alert" className={FIELD_ERROR}>{fieldErrors.directorTitle[0]}</p>}
      </div>
      <div>
        <span className={LABEL}>PIC pemesan</span>
        <SearchableSelect
          aria-label="PIC pemesan"
          value={poPicUserId}
          onChange={setPoPicUserId}
          options={options}
          placeholder="Pilih PIC pemesan"
          emptyText={usersError || "Tidak ada user aktif"}
          className={INPUT}
        />
        {!poPicUserId && <p role="status" className="mt-1 text-xs text-amber-700">{profile.poPic?.inactive ? "PIC sudah dihapus, pilih ulang." : "PIC pemesan belum dipilih."}</p>}
        {fieldErrors.poPicUserId?.[0] && <p role="alert" className={FIELD_ERROR}>{fieldErrors.poPicUserId[0]}</p>}
      </div>
      <p className="text-xs text-gray-500">Semua data ini dipakai di PO. PO yang sudah disubmit tetap memakai data lamanya.</p>
      </section>
      </div>
      <div className="mt-4 space-y-4">
      {error && <div role="alert" className={FORM_ERROR}>{error}</div>}
      {notice && <p role="status" className="text-xs text-green-700">{notice}</p>}
      <div className={FORM_FOOTER}>
        <Button type="submit">{saving ? "Menyimpan..." : "Simpan"}</Button>
      </div>
      </div>
      </fieldset>
    </form>
  );
}
