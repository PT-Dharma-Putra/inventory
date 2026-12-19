import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { fail, installFakeApi, paged, type FakeRequest } from '@/test/fake-api';
import { withUser } from '@/test/as-user';
import StockOpnameDetail from './StockOpnameDetail';

const nav = vi.hoisted(() => ({ pathname: '', push: vi.fn(), confirm: vi.fn(async () => true) }));
vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname, useParams: () => ({ id: '7' }), useRouter: () => ({ push: nav.push }) }));
vi.mock('@/shared/components/ConfirmHost', () => ({ confirmAction: nav.confirm, default: () => null }));
beforeEach(() => { nav.push.mockClear(); nav.confirm.mockClear(); });

const line = { itemId: 1, itemCode: 'B-1', itemName: 'Triplex', category: 'Bahan', unit: 'lbr', physicalQty: 8, note: 'Hasil audit', countedByName: 'Ani', countedAt: '2026-12-19T03:00:00Z', recountRequested: false, locationCode: 'A01', rackName: 'A', photo: null, systemQty: 10, difference: -2, systemPrice: 1000, currentStock: 10, movedSinceCount: false };
const header = { id: 7, month: 12, year: 2026, scope: 'ALL', scopeLabel: null, notes: null, status: 'SUBMITTED', createdBy: 1, createdByName: 'Ani', createdAt: '2026-12-19T02:00:00Z', submittedAt: '2026-12-19T05:00:00Z', progress: { filled: 1, total: 1 }, reconciliationId: null, lines: [line] };
const ppic = ['stock-opname.view', 'stock-opname.open', 'stock-reconciliation.view', 'stock-reconciliation.create', 'stock-reconciliation.post'];

const routes = (extra: Record<string, unknown> = {}) => ({ 'GET /api/v1/stock-opname/7': header, 'GET /api/v1/stock-opname/7/lines': paged([line]), ...extra });

describe('detail stok opname', () => {
  it('Gudang tidak pernah melihat stok sistem atau selisih', async () => {
    nav.pathname = '/dashboard/gudang/transaksi/stock-opname/7';
    installFakeApi(routes());
    render(withUser(<StockOpnameDetail />, ['stock-opname.view']));
    expect((await screen.findAllByText('Triplex')).length).toBeGreaterThan(0);
    expect(screen.queryByRole('columnheader', { name: /Stok sistem|Selisih|Nilai selisih/ })).toBeNull();
    expect(screen.queryByText('Bergerak setelah dihitung')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Setujui' })).toBeNull();
    expect(screen.queryByText('-2')).toBeNull();
  });

  it('PPIC: hitung ulang mengirim barang yang dipilih', async () => {
    nav.pathname = '/dashboard/ppic/transaksi/stock-opname/7';
    const api = installFakeApi(routes({ 'POST /api/v1/stock-opname/7/recount': { ...header, status: 'OPEN' } }));
    render(withUser(<StockOpnameDetail />, ppic));
    expect(await screen.findByRole('columnheader', { name: 'Stok sistem' })).not.toBeNull();
    expect(screen.getByText('-2')).not.toBeNull();
    fireEvent.click(await screen.findByLabelText('Pilih Triplex'));
    fireEvent.click(screen.getByRole('button', { name: 'Hitung ulang (1)' }));
    await waitFor(() => expect(api.calls('POST /api/v1/stock-opname/7/recount')).toHaveLength(1));
    expect(api.calls('POST /api/v1/stock-opname/7/recount')[0].body).toEqual({ itemIds: [1] });
  });

  it('PPIC: Setujui memakai satu Idempotency-Key walau diulang dan menampilkan pesan 409 utuh', async () => {
    nav.pathname = '/dashboard/ppic/transaksi/stock-opname/7';
    let calls = 0;
    const api = installFakeApi(routes({
      'POST /api/v1/stock-reconciliations': (req: FakeRequest) => (++calls === 1 ? fail(409, 'Stok Triplex akan menjadi negatif (-3)') : { id: 12, skipped: [], lines: [], opnameId: 7, body: req.body }),
    }));
    render(withUser(<StockOpnameDetail />, ppic));
    fireEvent.click(await screen.findByRole('button', { name: 'Setujui' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/1 barang akan berubah stoknya/)).not.toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Setujui' }));
    expect((await within(dialog).findByRole('alert')).textContent).toBe('Stok Triplex akan menjadi negatif (-3)');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Setujui' }));
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith('/dashboard/ppic/transaksi/pemutihan-stok/12'));
    const keys = api.calls('POST /api/v1/stock-reconciliations').map((c) => c.headers.get('Idempotency-Key'));
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBeTruthy();
    expect(keys[1]).toBe(keys[0]);
    expect(api.calls('POST /api/v1/stock-reconciliations')[0].body).toEqual({ opnameId: 7 });
  });

  it('menolak ID atau izin yang tidak sesuai', async () => {
    nav.pathname = '/dashboard/gudang/transaksi/stock-opname/7';
    const api = installFakeApi(routes());
    render(withUser(<StockOpnameDetail />, []));
    expect(screen.getByRole('alert').textContent).toContain('tidak punya izin');
    expect(api.calls('GET /api/v1/stock-opname/7')).toHaveLength(0);
  });
});
