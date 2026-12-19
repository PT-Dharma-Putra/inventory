import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { installFakeApi, paged } from '@/test/fake-api';
import { withUser } from '@/test/as-user';
import { StockOpnameList } from './StockOpname';

const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', async () => {
  const { navMock } = await import('@/test/next-navigation');
  return navMock('/dashboard/gudang/transaksi/stock-opname', { push: nav.push });
});
beforeEach(() => nav.push.mockClear());

const row = (id: number, status: string, over: Record<string, unknown> = {}) => ({
  id, month: 12, year: 2026, scope: 'MOVED_TODAY', scopeLabel: 'Barang bergerak hari ini (2026-12-19)', notes: null, status, createdBy: 1, createdByName: 'Ani',
  createdAt: '2026-12-19T02:00:00Z', submittedAt: null, lineCount: 10, progress: { filled: 4, total: 10 }, reconciliationId: null, ...over,
});

describe('daftar stok opname', () => {
  it('Mulai hanya muncul dengan stock-opname.open dan membuka layar hitung setelah berhasil', async () => {
    const api = installFakeApi({ 'GET /api/v1/stock-opname': paged([row(1, 'OPEN')]), 'POST /api/v1/stock-opname': row(9, 'OPEN'), 'GET /api/v1/items/categories': [], 'GET /api/v1/locations': paged([]) });
    const { unmount } = render(withUser(<StockOpnameList basePath="/dashboard/gudang" mode="gudang" />, ['stock-opname.view', 'stock-opname.create']));
    await screen.findByText('Sedang dihitung');
    expect(screen.queryByRole('button', { name: 'Mulai' })).toBeNull();
    unmount();

    render(withUser(<StockOpnameList basePath="/dashboard/gudang" mode="gudang" />, ['stock-opname.view', 'stock-opname.create', 'stock-opname.open']));
    fireEvent.click(await screen.findByRole('button', { name: 'Mulai' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Mulai' }));
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith('/dashboard/gudang/transaksi/stock-opname/isi/9'));
    const post = api.calls('POST /api/v1/stock-opname')[0];
    expect(post.body).toEqual({ scope: 'MOVED_TODAY' });
    expect(post.headers.get('Idempotency-Key')).toBeTruthy();
  });

  it('baris OPEN membuka layar hitung untuk Gudang dan detail untuk PPIC; selisih hanya untuk PPIC', async () => {
    installFakeApi({ 'GET /api/v1/stock-opname': paged([row(1, 'OPEN', { diffCount: 3 }), row(2, 'SUBMITTED', { diffCount: 3 })]) });
    const { unmount } = render(withUser(<StockOpnameList basePath="/dashboard/gudang" mode="gudang" />, ['stock-opname.view', 'stock-opname.create']));
    fireEvent.click((await screen.findByText('Sedang dihitung')).closest('tr')!);
    expect(nav.push).toHaveBeenCalledWith('/dashboard/gudang/transaksi/stock-opname/isi/1');
    expect(screen.queryByRole('columnheader', { name: 'Selisih' })).toBeNull();
    unmount();

    render(withUser(<StockOpnameList basePath="/dashboard/ppic" mode="ppic" />, ['stock-opname.view', 'stock-opname.open', 'stock-reconciliation.create']));
    fireEvent.click((await screen.findByText('Menunggu PPIC')).closest('tr')!);
    expect(nav.push).toHaveBeenCalledWith('/dashboard/ppic/transaksi/stock-opname/2');
    expect(screen.getByRole('columnheader', { name: 'Selisih' })).not.toBeNull();
  });
});
