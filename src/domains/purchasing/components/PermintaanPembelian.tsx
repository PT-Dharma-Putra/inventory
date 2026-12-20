"use client";

import React from 'react';
import PermintaanPembelianPPIC from '@/domains/ppic/components/PermintaanPembelian';
import { PURCHASING_STEP, type PermintaanPembelian } from '@/domains/ppic/data/pembelian';
import { rekap_pembelian_path } from '@/domains/purchasing/data/pembelian';
import DaftarPoPermintaan from './DaftarPoPermintaan';
import RincianPermintaanPurchasing from './RincianPermintaanPurchasing';

function AksiPurchasing({ permintaan }: { permintaan: PermintaanPembelian }) {
  if (permintaan.statusApi === 'approved') {
    // Semua baris sudah masuk PO aktif: tidak perlu PO baru.
    // Status "sudah dipesan" cukup tampil sebagai badge di samping judul PO.
    return null;
  }
  if (permintaan.statusApi === 'pending') {
    return <p className="text-sm text-gray-600">{permintaan.currentStepOrder === PURCHASING_STEP ? 'Lengkapi supplier, harga, dan Jumlah dibeli, lalu Generate PO.' : 'Menunggu persetujuan PPIC.'}</p>;
  }
  return <p className="text-sm text-gray-600">Status permintaan: {permintaan.status}</p>;
}

// Varian halaman dengan konteks asal; halaman route hanya mengekspor komponen tanpa prop.
export function PermintaanPembelianDetail({ backPath = rekap_pembelian_path, fromPoBarang = false }: { backPath?: string; fromPoBarang?: boolean }) {
  return (
    <PermintaanPembelianPPIC
      backPath={backPath}
      title="Detail"
      showApprovalHistory={false}
      detailBarang={(permintaan) => <RincianPermintaanPurchasing key={permintaan.id} permintaan={permintaan} fromPoBarang={fromPoBarang} />}
      actions={(permintaan) => <AksiPurchasing permintaan={permintaan} />}
      sections={(permintaan) => <DaftarPoPermintaan permintaan={permintaan} />}
    />
  );
}

export default function PermintaanPembelianPurchasing() {
  return <PermintaanPembelianDetail />;
}
