import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { fail, installFakeApi, paged, type FakeRequest } from '@/test/fake-api';
import { withUser } from '@/test/as-user';
import StockOpnameIsi from './StockOpnameIsi';

const nav = vi.hoisted(() => ({ push: vi.fn(), confirm: vi.fn(async () => true) }));
vi.mock('next/navigation', () => ({ useParams: () => ({ id: '7' }), usePathname: () => '/dashboard/gudang/transaksi/stock-opname/isi/7', useRouter: () => ({ push: nav.push }) }));
vi.mock('@/shared/components/ConfirmHost', () => ({ confirmAction: nav.confirm, default: () => null }));
beforeEach(() => { nav.push.mockClear(); nav.confirm.mockClear(); localStorage.clear(); });

const line = (itemId: number, name: string, over: Record<string, unknown> = {}) => ({
  itemId, itemCode: `B-${itemId}`, itemName: name, category: 'Bahan', unit: 'kg', physicalQty: null, note: null, countedByName: null, countedAt: null,
  recountRequested: false, locationCode: `A0${itemId}`, rackName: 'A', photo: null, ...over,
});
const header = (filled = 0) => ({
  id: 7, month: 12, year: 2026, scope: 'ALL', scopeLabel: null, notes: null, status: 'OPEN', createdBy: 1, createdByName: 'Ani',
  createdAt: '2026-12-19T02:00:00Z', submittedAt: null, progress: { filled, total: 2 }, reconciliationId: null, lines: [],
});
const progress = { filled: 1, total: 2 };

function setup(patch: (req: FakeRequest, call: number) => unknown, filled = 0, rows = [line(1, 'Triplex'), line(2, 'Paku')], total = rows.length) {
  let calls = 0;
  const api = installFakeApi({
    'GET /api/v1/stock-opname/7': header(filled),
    'GET /api/v1/stock-opname/7/lines': { ...paged(rows), total },
    'GET /api/v1/items/categories': [],
    'GET /api/v1/locations': paged([]),
    'PATCH /api/v1/stock-opname/7/lines': (req: FakeRequest) => patch(req, ++calls),
    'POST /api/v1/stock-opname/7/submit': header(),
  });
  render(withUser(<StockOpnameIsi />, ['stock-opname.view', 'stock-opname.create']));
  return api;
}
const ok = { saved: [{ itemId: 1, physicalQty: 5, countedByName: 'Ani', countedAt: null }], conflicts: [], progress };
const input = (name: string) => screen.findByLabelText(`Jumlah fisik ${name}`) as Promise<HTMLInputElement>;

describe('layar hitung stok opname', () => {
  it('Enter menyimpan hanya barang itu lalu pindah ke kolom berikutnya', async () => {
    const api = setup(() => ok);
    const first = await input('Triplex');
    const second = await input('Paku');
    fireEvent.change(first, { target: { value: '5' } });
    fireEvent.keyDown(first, { key: 'Enter' });
    await waitFor(() => expect(screen.getAllByText('Tersimpan').length).toBeGreaterThan(0));
    const calls = api.calls('PATCH /api/v1/stock-opname/7/lines');
    expect(calls).toHaveLength(1);
    expect(calls[0].body).toEqual({ lines: [{ itemId: 1, physicalQty: 5, countId: expect.any(String) }] });
    expect(document.activeElement).toBe(second);
  });

  it('gagal simpan mempertahankan isian dan coba lagi memakai countId yang sama', async () => {
    const api = setup((_, call) => (call === 1 ? fail(500, 'Server error') : ok));
    const first = await input('Triplex');
    fireEvent.change(first, { target: { value: '5' } });
    fireEvent.blur(first);
    fireEvent.click((await screen.findAllByRole('button', { name: 'Gagal, coba lagi' }))[0]);
    await waitFor(() => expect(api.calls('PATCH /api/v1/stock-opname/7/lines')).toHaveLength(2));
    const [one, two] = api.calls('PATCH /api/v1/stock-opname/7/lines').map((c) => (c.body as { lines: { countId: string }[] }).lines[0].countId);
    expect(one).toBeTruthy();
    expect(two).toBe(one);
    expect(first.value).toBe('5');
  });

  it('bentrok memberi pilihan dan "Pakai hitungan saya" mengirim replace', async () => {
    const conflict = { saved: [], conflicts: [{ itemId: 1, physicalQty: 3, countedByName: 'Budi', countedAt: '2026-12-19T03:00:00Z' }], progress };
    const api = setup((_, call) => (call === 1 ? conflict : ok));
    const first = await input('Triplex');
    fireEvent.change(first, { target: { value: '5' } });
    fireEvent.blur(first);
    expect((await screen.findAllByText(/Sudah dihitung Budi \(3\) pukul/)).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: 'Biarkan' }).length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByRole('button', { name: 'Pakai hitungan saya' })[0]);
    await waitFor(() => expect(api.calls('PATCH /api/v1/stock-opname/7/lines')).toHaveLength(2));
    expect((api.calls('PATCH /api/v1/stock-opname/7/lines')[1].body as { lines: object[] }).lines[0]).toMatchObject({ itemId: 1, physicalQty: 5, replace: true });
  });

  it('Selesai dengan barang belum dihitung meminta konfirmasi dan mengirim allowUncounted', async () => {
    const api = setup(() => ok, 1);
    await input('Triplex');
    fireEvent.click(await screen.findByRole('button', { name: 'Selesai' }));
    await waitFor(() => expect(nav.confirm).toHaveBeenCalled());
    expect((nav.confirm.mock.calls[0] as unknown as [{ title: string }])[0].title).toBe('1 barang belum dihitung dan tidak ikut diputihkan');
    await waitFor(() => expect(api.calls('POST /api/v1/stock-opname/7/submit')).toHaveLength(1));
    expect(api.calls('POST /api/v1/stock-opname/7/submit')[0].body).toEqual({ allowUncounted: true });
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith('/dashboard/gudang/transaksi/stock-opname'));
  });

  it('hitung ulang tampil kosong dan angka yang sama tetap terkirim', async () => {
    const api = setup(() => ok, 1, [line(1, 'Triplex', { physicalQty: 5, recountRequested: true }), line(2, 'Paku')]);
    const first = await input('Triplex');
    expect(first.value).toBe('');
    fireEvent.change(first, { target: { value: '5' } });
    fireEvent.blur(first);
    await waitFor(() => expect(api.calls('PATCH /api/v1/stock-opname/7/lines')).toHaveLength(1));
  });

  it('di tab Belum dihitung, Enter di barang terakhir memuat ulang halaman yang sama, bukan melewati satu halaman', async () => {
    const api = setup(() => ok, 0, [line(1, 'Triplex'), line(2, 'Paku')], 40);
    const last = await input('Paku');
    fireEvent.change(last, { target: { value: '5' } });
    fireEvent.keyDown(last, { key: 'Enter' });
    await waitFor(() => expect(api.calls('GET /api/v1/stock-opname/7/lines')).toHaveLength(2));
    expect(api.calls('GET /api/v1/stock-opname/7/lines')[1].query.get('page')).toBe('1');
  });
});
