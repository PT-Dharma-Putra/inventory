import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import PermintaanPembelianPreviewModal from './PermintaanPembelianPreviewModal';
import { emptyRow } from './PermintaanPembelianBarisTable';

describe('PermintaanPembelianPreviewModal', () => {
  it('menampilkan 30 baris dengan judul "Barang (30)" dan total jumlah', () => {
    const rows = Array.from({ length: 30 }, (_, i) => ({ ...emptyRow, namaBarang: `Barang ${i + 1}`, qty: '2', satuan: 'Pcs', proyek: 'P' }));
    render(<PermintaanPembelianPreviewModal header={{ bagian: 'PPIC', namaPemohon: 'Dewi', jabatan: 'Staf', tanggalPengajuan: '2026-12-01' }}
      rows={rows} isGudang={false} confirmLabel="Konfirmasi ajukan" saving={false} onBack={vi.fn()} onConfirm={vi.fn()} />);
    expect(screen.getByText('Barang')).toBeTruthy();
    expect(screen.getByText('(30)')).toBeTruthy();
    expect(screen.getByText('Barang 1')).toBeTruthy();
    expect(screen.getByText('Barang 30')).toBeTruthy();
    expect(screen.getAllByText('60')).toHaveLength(2);
  });
});
