"use client";

import { useAuthUser } from '@/domains/auth/user-context';
import { NAV_DIVISIONS } from '@/domains/auth/nav';
import TambahPermintaanPembelianPPIC from './PermintaanPembelianTambah';

// Identitas pemohon diisi dari akun login dan dikunci, seperti pada form Gudang.
// basePath menentukan divisi tujuan setelah permintaan disimpan.
export default function PermintaanPembelianTambahDariAkun({ basePath, fallbackBagian }: { basePath: string; fallbackBagian: string }) {
  const user = useAuthUser();
  const initialPemohon = user ? {
    // The profile identity (set by Superadmin) is what the form prints; never derived from username or role.
    bagian: user.department ?? NAV_DIVISIONS.find((division) => division.domains?.includes(user.domainCode ?? ''))?.label ?? fallbackBagian,
    namaPemohon: user.fullName ?? '',
    jabatan: user.position ?? '',
  } : undefined;
  // Nama dan jabatan terkunci dari profil; kalau kosong, form tidak bisa diajukan sampai Superadmin melengkapi.
  const identitasBelumLengkap = !user?.fullName?.trim() || !user.position?.trim();
  return <TambahPermintaanPembelianPPIC basePath={basePath} initialPemohon={initialPemohon} readOnlyPemohon identitasBelumLengkap={identitasBelumLengkap} />;
}
