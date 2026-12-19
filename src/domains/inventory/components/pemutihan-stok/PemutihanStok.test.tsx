import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { installFakeApi, paged } from '@/test/fake-api';
import { withUser } from '@/test/as-user';
import PemutihanStokPpic from './PemutihanStokPpic';
import PemutihanStokDetail from './PemutihanStokDetail';

const nav = vi.hoisted(() => ({ id: '5', pathname: '/dashboard/ppic/transaksi/pemutihan-stok/5', push: vi.fn(), confirm: vi.fn(async () => true) }));
vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname, useParams: () => ({ id: nav.id }), useRouter: () => ({ push: nav.push }) }));
vi.mock('@/shared/components/ConfirmHost', () => ({ confirmAction: nav.confirm, default: () => null }));
beforeEach(() => { nav.pathname = '/dashboard/ppic/transaksi/pemutihan-stok/5'; nav.push.mockClear(); });

const head = { id: 5, opnameId: 7, month: 12, year: 2026, notes: null, createdBy: 1, createdAt: '2026-12-19T05:00:00Z' };
const line = { itemId: 1, itemCode: 'B-1', itemName: 'Triplex', unit: 'lbr', physicalQty: 8, unitPrice: 1000, note: 'rak A', countedByName: 'Ani', countedAt: '2026-12-19T03:00:00Z', reviewedSystemQty: 10, difference: -2, stockBefore: 10, stockAfter: 8 };
const posted = { ...head, status: 'POSTED', postedBy: 3, postedByName: 'PPIC', postedAt: '2026-12-19T06:00:00Z', lines: [line] };
const ppicPerms = ['stock-reconciliation.view', 'stock-reconciliation.create', 'stock-reconciliation.post'];

describe('pemutihan stok', () => {
  it('daftar tanpa tombol buat dan menautkan ke opname', async () => {
    nav.pathname = '/dashboard/ppic/transaksi/pemutihan-stok';
    installFakeApi({ 'GET /api/v1/stock-reconciliations': paged([{ ...posted, lineCount: 1 }]) });
    render(withUser(<PemutihanStokPpic />, ppicPerms));
    expect(await screen.findByText('Sudah diputihkan')).not.toBeNull();
    expect(screen.queryByRole('link', { name: /^Buat$/ })).toBeNull();
    expect(screen.getByRole('link', { name: 'Opname #7' }).getAttribute('href')).toBe('/dashboard/ppic/transaksi/stock-opname/7');
  });

  it('detail Gudang menyembunyikan kolom stok sistem, selisih, dan stok sebelum/sesudah', async () => {
    nav.pathname = '/dashboard/gudang/transaksi/pemutihan-stok/5';
    installFakeApi({ 'GET /api/v1/stock-reconciliations/5': { ...posted, lines: [{ ...line, reviewedSystemQty: null, difference: null, stockBefore: null, stockAfter: null }] } });
    render(withUser(<PemutihanStokDetail />, ['stock-reconciliation.view']));
    await screen.findByText('Triplex');
    expect(screen.queryByRole('columnheader', { name: /Stok sistem|Selisih|Stok sebelum|Stok sesudah/ })).toBeNull();
    expect(screen.getByRole('columnheader', { name: 'Fisik' })).not.toBeNull();
  });

  it('detail PPIC menampilkan stok sebelum dan sesudah; DRAFT lama diposting lewat /post', async () => {
    const api = installFakeApi({
      'GET /api/v1/stock-reconciliations/5': { ...posted, status: 'DRAFT', postedBy: null, postedByName: null, postedAt: null, lines: [{ ...line, stockBefore: null, stockAfter: null }] },
      'POST /api/v1/stock-reconciliations/5/post': posted,
    });
    render(withUser(<PemutihanStokDetail />, ppicPerms));
    expect(await screen.findByRole('columnheader', { name: 'Stok sebelum' })).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Setujui' }));
    await waitFor(() => expect(api.calls('POST /api/v1/stock-reconciliations/5/post')).toHaveLength(1));
    expect(api.calls('POST /api/v1/stock-reconciliations/5/post')[0].headers.get('Idempotency-Key')).toBeTruthy();
  });
});
