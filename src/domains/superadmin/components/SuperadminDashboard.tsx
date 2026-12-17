"use client";

import DataTable from "@/shared/components/DataTable";
import StatusBadge from "@/shared/components/StatusBadge";
import React from "react";
import Link from "next/link";
import { 
  Warehouse, PackageCheck, UserCog, ShoppingCart,
  Users, ArrowRight, UserPlus
} from "lucide-react";
import { listUsers } from "../api";
import { useApiData } from "@/shared/lib/use-api-data";
import PageTitle from '@/shared/components/PageTitle';

const divisions = [
  { 
    name: "Gudang", 
    path: "/dashboard/gudang", 
    icon: Warehouse,
    color: "from-orange-500 to-red-500",
    bgColor: "bg-orange-50",
    description: "Manajemen stok, barang masuk/keluar, dan inventori."
  },
  {
    name: "Gudang Barang Jadi",
    path: "/dashboard/gudang-barang-jadi",
    icon: PackageCheck,
    color: "from-rose-500 to-pink-500",
    bgColor: "bg-rose-50",
    description: "Penyimpanan barang hasil produksi, barang masuk/keluar."
  },
  { 
    name: "PPIC", 
    path: "/dashboard/ppic", 
    icon: UserCog, 
    color: "from-purple-500 to-indigo-500", 
    bgColor: "bg-purple-50",
    description: "Perencanaan produksi, kontrol inventori, dan dokubah." 
  },
  { 
    name: "Purchasing", 
    path: "/dashboard/purchasing", 
    icon: ShoppingCart, 
    color: "from-teal-500 to-emerald-500", 
    bgColor: "bg-teal-50",
    description: "Pengadaan barang, manajemen supplier, dan penawaran harga." 
  },
];

export default function SuperAdminDashboard() {
  const { data: users, loading, error } = useApiData(
    () => listUsers({ pageSize: 10 }),
    "dashboard-users",
    "Gagal memuat daftar user.",
  );
  const members = users?.rows ?? [];

  return (
    <div className="space-y-(--section-gap) animate-in fade-in duration-500">
      <PageTitle
        title="Super admin dashboard"
        description="Kontrol penuh sistem dan manajemen akses pengguna."
        actions={
          <Link
            href="/dashboard/superadmin/users"
            className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary/90 transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            Kelola Data User
          </Link>
        }
      />

      {/* Division Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        {divisions.map((div) => {
          const Icon = div.icon;
          return (
            <Link 
              key={div.name} 
              href={div.path}
              className="group relative bg-white p-8 rounded-lg border border-gray-200 transition-all duration-300"
            >
              <div className={`w-16 h-16 rounded-2xl bg-linear-to-br ${div.color} flex items-center justify-center text-white mb-6 group-hover:scale-110 transition-transform`}>
                <Icon className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-gray-800 mb-2">{div.name}</h3>
              <p className="text-gray-500 text-sm leading-relaxed mb-6">
                {div.description}
              </p>
              <div className="flex items-center text-blue-600 font-bold text-sm">
                Lihat Selengkapnya
                <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Member Management Table */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="p-6 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
              <Users className="w-5 h-5" />
            </div>
            <h2 className="text-sm font-semibold text-gray-900">Daftar User</h2>
          </div>
          <Link
            href="/dashboard/superadmin/users"
            className="px-4 py-2 text-sm font-medium text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
          >
            Lihat Semua ({users?.total ?? 0})
          </Link>
        </div>
        <div className="overflow-x-auto">
          <DataTable
            columns={[
              {
                key: "username",
                label: "Nama",
                render: (member) => (
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 font-bold">
                      {member.username.charAt(0).toUpperCase()}
                    </div>
                    <span className="font-semibold text-gray-700">{member.username}</span>
                  </div>
                ),
              },
              { key: "roleName", label: "Role", render: (member) => <StatusBadge tone="blue">{member.roleName}</StatusBadge> },
              { key: "email", label: "Email", className: "text-gray-500" },
            ]}
            rows={error ? [] : members}
            rowKey={(member) => member.id}
            loading={loading}
            empty={error ? <span className="text-red-500">{error}</span> : "Belum ada user."}
          />
        </div>
      </div>
    </div>
  );
}
