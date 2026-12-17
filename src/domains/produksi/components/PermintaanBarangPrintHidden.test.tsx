import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import PermintaanBarang from '@/app/dashboard/produksi/transaksi/permintaan-barang/page';
import { AuthUserProvider } from '@/domains/auth/user-context';
import { installFakeApi, paged } from '@/test/fake-api';
vi.mock('next/navigation', async () => (await import('@/test/next-navigation')).navMock('/dashboard/produksi/transaksi/permintaan-barang'));

vi.mock('@/domains/produksi/features', () => ({ PERMINTAAN_BARANG_ENABLED: true, PERMINTAAN_BARANG_PRINT_ENABLED: false }));

describe('cetak dan checklist permintaan disembunyikan sementara', () => {
  it.each([false, true])('tidak merender kontrol cetak atau checkbox, superadmin=%s', async (isSuperadmin) => {
    const request = {
      id: 1, requestDate: '2026-12-03', spk: 'SPK-1', clientName: 'PT A', productionItem: 'Meja',
      toolGroup: 'Rudi', status: 'PENDING', notes: null, lineCount: 1,
      lines: [{ itemId: 1, itemCode: 'BRG-1', itemName: 'Triplex', unit: 'Lembar', locationCode: 'A01', qty: 2 }],
    };
    const api = installFakeApi({ 'GET /api/v1/material-requests': paged([request]), 'GET /api/v1/material-requests/1': request });
    render(<AuthUserProvider user={{ id: 1, username: 'produksi', email: 'p@example.test', roleId: 2, roleName: 'Produksi', domainCode: 'produksi', isSuperadmin, permissions: ['material-request.view', 'material-request.create'] }}><PermintaanBarang /></AuthUserProvider>);
    await screen.findByText('SPK-1');
    expect(screen.queryByRole('button', { name: 'Cetak', hidden: true })).toBeNull();
    expect(screen.queryByRole('checkbox', { hidden: true })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Bersihkan pilihan', hidden: true })).toBeNull();
    expect(screen.getAllByRole('columnheader')[1].textContent).toBe('SPK');
    expect(screen.getByRole('button', { name: 'Buat Permintaan' })).toBeTruthy();
    expect(api.calls('GET /api/v1/material-requests/1')).toHaveLength(0);
    fireEvent.click((await screen.findByText('SPK-1')).closest('tr')!);
    expect(await screen.findByText('Triplex')).toBeTruthy();
  });
});
