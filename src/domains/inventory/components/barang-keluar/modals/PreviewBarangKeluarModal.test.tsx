import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import PreviewBarangKeluarModal from './PreviewBarangKeluarModal';
import type { FormBarangKeluar } from '../types';

describe('PreviewBarangKeluarModal', () => {
  it('menampilkan 30 baris dan total yang benar', () => {
    const form: FormBarangKeluar = {
      namaPengambil: 'Budi', client: 'PT A', stockId: '', tanggal: '2026-12-01', spk: 'SPK-1', namaItem: 'Lemari',
      recipientType: 'production' as FormBarangKeluar['recipientType'],
      baris: Array.from({ length: 30 }, (_, i) => ({
        key: `k${i}`, manual: false, itemId: i + 1, code: `C${i}`, name: `Material ${i + 1}`, unit: 'pcs', stock: 100, qty: '2', dokubah: '',
      })),
    };
    render(<PreviewBarangKeluarModal form={form} mode="spk" saving={false} disabled={false} cetak={false} error=""
      onBack={vi.fn()} onConfirm={vi.fn()} />);
        expect(screen.getByText('(30)')).toBeTruthy();
    expect(screen.getAllByText(/^Material \d+$/)).toHaveLength(30);
    const total = screen.getByText('Total').closest('tr')!;
    expect(within(total).getByText('60')).toBeTruthy();
  });
});
