"use client";

import { useState, type FormEvent } from "react";
import { AlertCircle } from "lucide-react";
import { getCompanyProfile, listUsers, updateCompanyProfile } from "@/domains/superadmin/api";
import type { CompanyProfile } from "@/domains/superadmin/types";
import { ApiError } from "@/shared/lib/api-client";
import { fetchAllPages } from "@/shared/lib/fetch-all";
import { useApiData } from "@/shared/lib/use-api-data";
import SearchableSelect from "@/shared/components/SearchableSelect";

const fieldClass = "w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500";
const labelClass = "block text-xs font-bold text-gray-700 uppercase mb-1";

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
    <div className="space-y-6 animate-in fade-in duration-500">
      <div>
        <h1 className="text-xl font-bold text-gray-800 tracking-tight uppercase">PROFIL PERUSAHAAN</h1>
        <p className="text-gray-500 text-sm mt-1">Direktur dan PIC pemesan yang tercetak di PO Barang.</p>
      </div>
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 max-w-2xl">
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

function ProfilForm({ profile, users, usersError, onSaved }: {
  profile: CompanyProfile;
  users: { id: number; username: string; fullName: string | null; phone: string | null }[];
  usersError?: string;
  onSaved: (profile: CompanyProfile) => void;
}) {
  const [directorName, setDirectorName] = useState(profile.directorName);
  const [directorTitle, setDirectorTitle] = useState(profile.directorTitle);
  // A deleted PIC is not offered in the list, so the field starts empty and the user picks again.
  const [poPicUserId, setPoPicUserId] = useState(profile.poPic && !profile.poPic.inactive ? String(profile.poPic.userId) : "");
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
        directorName: directorName.trim(),
        directorTitle: directorTitle.trim(),
        poPicUserId: poPicUserId ? Number(poPicUserId) : null,
      });
      onSaved(next);
      setNotice("Profil perusahaan tersimpan.");
    } catch (err) {
      if (err instanceof ApiError && err.errors && !Array.isArray(err.errors)) setFieldErrors(err.errors);
      setError(err instanceof ApiError ? err.message : "Gagal menyimpan profil perusahaan.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" aria-label="Profil perusahaan">
      <div>
        <label htmlFor="profil-director-name" className={labelClass}>Nama Direktur</label>
        <input id="profil-director-name" type="text" maxLength={150} value={directorName} onChange={(e) => setDirectorName(e.target.value)} className={fieldClass} />
        {fieldErrors.directorName?.[0] && <p role="alert" className="mt-1 text-xs text-red-600">{fieldErrors.directorName[0]}</p>}
      </div>
      <div>
        <label htmlFor="profil-director-title" className={labelClass}>Jabatan Direktur</label>
        <input id="profil-director-title" type="text" maxLength={100} value={directorTitle} onChange={(e) => setDirectorTitle(e.target.value)} className={fieldClass} />
        {fieldErrors.directorTitle?.[0] && <p role="alert" className="mt-1 text-xs text-red-600">{fieldErrors.directorTitle[0]}</p>}
      </div>
      <div>
        <span className={labelClass}>PIC Pemesan</span>
        <SearchableSelect
          aria-label="PIC Pemesan"
          value={poPicUserId}
          onChange={setPoPicUserId}
          options={options}
          placeholder="Pilih PIC pemesan"
          emptyText={usersError || "Tidak ada user aktif"}
          className={fieldClass}
        />
        {profile.poPic?.inactive && <p role="status" className="mt-1 text-xs text-amber-700">PIC sudah dihapus, pilih ulang.</p>}
        {!profile.poPic && <p role="status" className="mt-1 text-xs text-amber-700">PIC pemesan belum dipilih.</p>}
        {fieldErrors.poPicUserId?.[0] && <p role="alert" className="mt-1 text-xs text-red-600">{fieldErrors.poPicUserId[0]}</p>}
      </div>
      {error && (
        <div className="p-3 bg-red-50 text-red-600 text-xs rounded-xl flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          {error}
        </div>
      )}
      {notice && <p role="status" className="text-xs text-green-700">{notice}</p>}
      <button type="submit" disabled={saving} className="px-5 py-2.5 bg-blue-600 text-white rounded-xl font-bold shadow-lg shadow-blue-200 hover:bg-blue-700 active:scale-95 transition-all text-sm disabled:opacity-60">
        {saving ? "Menyimpan..." : "Simpan"}
      </button>
    </form>
  );
}
