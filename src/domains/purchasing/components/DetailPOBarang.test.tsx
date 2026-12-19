import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import DetailPOBarang from '@/app/dashboard/purchasing/transaksi/buat-po-barang/detail-po/[id]/page';
import { installFakeApi, fail } from '@/test/fake-api';
import { withUser } from '@/test/as-user';
import type { PurchaseOrder } from '@/domains/purchasing/types';

vi.mock('next/navigation', () => ({ useParams: () => ({ id: '54' }) }));

const po: PurchaseOrder = {
  id: 54, nomorPo: 'PO-054', approvalRequestId: null, tanggalPo: '2026-11-14',
  supplierId: 540, supplierName: 'Jaya Kusuma', picSupplier: 'Rina / 081200000540',
  supplierAddress: 'Jl Banjeng', supplierPhone: '0383989383', supplierNpwp: '023973838', supplierBank: 'Bank Indonesia',
  dppLain: 1833, persenPpn: 12, jasa: 0,
  subtotal: 2000, nilaiPpn: 220, grandTotal: 2220, createdBy: 1, createdAt: '2026-11-14T00:00:00Z',
  status: 'ISSUED', submittedAt: '2026-11-14T08:00:00Z', submittedBy: 1, cancelledAt: null, cancelledBy: null, cancelReason: null,
  barang: [{ id: 5401, kodeBarang: 'b01-tri4-jk-001', namaBarang: 'Triplex 4mm', satuan: 'Lembar', noSpk: 'SPK-9', jumlah: 1, qtyReceived: 1, sisa: 0, hargaSatuan: 2000, diskon: 0, receipts: [] }],
};

describe('Detail PO Barang', () => {
  it('loads the saved PO by its ID and shows read-only contents and server totals', async () => {
    const api = installFakeApi({ 'GET /api/v1/purchase-orders/54': po, 'GET /api/v1/company-profile': { directorName: 'Yosef Boyke Dharma', directorTitle: 'Direktur Utama', poPic: { userId: 3, fullName: 'Betty', phone: '83104928042', inactive: false } } });
    render(withUser(<DetailPOBarang />, ['purchase-order.view']));
    expect(screen.getByRole('status').textContent).toBe('Memuat detail PO...');
    await screen.findByText('PO-054');
    expect(screen.getAllByText('14/11/2026').length).toBeGreaterThanOrEqual(2);
    const supplierTable = screen.getByRole('table', { name: 'Data supplier PO' });
    const pemesanTable = screen.getByRole('table', { name: 'Data pemesan PO' });
    expect(within(supplierTable).getByRole('row', { name: 'Nama Perusahaan Jaya Kusuma' })).toBeTruthy();
    expect(within(supplierTable).getByText('Jl Banjeng / 0383989383')).toBeTruthy();
    expect(within(supplierTable).getByText('023973838')).toBeTruthy();
    expect(within(supplierTable).getByText('Bank Indonesia')).toBeTruthy();
    expect(within(pemesanTable).getByText('SPK-9')).toBeTruthy();
    expect(within(pemesanTable).getByText('Betty / 83104928042')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Tujuan Pemesanan (Supplier)' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Pemesan' })).toBeTruthy();
    expect(screen.getByText('Rina / 081200000540')).toBeTruthy();
    const row = screen.getByRole('row', { name: /b01-tri4-jk-001/ });
    expect(within(row).getByText('Triplex 4mm')).toBeTruthy();
    expect(within(row).getByText('Lembar')).toBeTruthy();
    expect(within(row).getByText('SPK-9')).toBeTruthy();
    expect(within(row).getByText('0')).toBeTruthy();
    expect(within(row).getByText('Rp. 0')).toBeTruthy();
    expect(screen.getByText('Grand Total').parentElement?.textContent).toContain('Rp. 2.220');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Lihat Permintaan Pembelian Asal' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Kembali ke PO Barang' }).getAttribute('href')).toBe('/dashboard/purchasing/transaksi/buat-po-barang');
    expect(api.calls('GET /api/v1/purchase-orders/54')).toHaveLength(1);
    expect(api.calls('GET /api/v1/approvals/54')).toHaveLength(0);
    expect(api.calls('GET /api/v1/suppliers')).toHaveLength(0);
  });

  it.each([false, true])('guards the original request link with approval permission=%s', async (canReview) => {
    installFakeApi({ 'GET /api/v1/purchase-orders/54': { ...po, approvalRequestId: 9 } });
    render(withUser(<DetailPOBarang />, ['purchase-order.view', ...(canReview ? ['purchase-request.approve'] : [])]));
    await screen.findByText('PO-054');
    const link = screen.queryByRole('link', { name: 'Lihat Permintaan Pembelian Asal' });
    expect(!!link).toBe(canReview);
    if (link) expect(link.getAttribute('href')).toBe('/dashboard/purchasing/transaksi/buat-po-barang/permintaan-pembelian/9');
  });

  it('does not fetch PO data without purchase-order.view', async () => {
    const api = installFakeApi({});
    render(withUser(<DetailPOBarang />, ['purchase-order.create']));
    expect(screen.getByRole('alert').textContent).toBe('Anda tidak memiliki izin untuk melihat PO Barang.');
    expect(api.calls('GET /api/v1/purchase-orders/54')).toHaveLength(0);
  });

  it('shows missing PO errors and keeps the list navigation available', async () => {
    installFakeApi({ 'GET /api/v1/purchase-orders/54': fail(404, 'PO tidak ditemukan') });
    render(withUser(<DetailPOBarang />, ['purchase-order.view']));
    expect((await screen.findByRole('alert')).textContent).toBe('PO tidak ditemukan');
    expect(screen.getByRole('link', { name: 'Kembali ke PO Barang' })).toBeTruthy();
  });

  it('shows a draft notice and an edit link for a draft PO with update permission', async () => {
    installFakeApi({ 'GET /api/v1/purchase-orders/54': { ...po, status: 'DRAFT', submittedAt: null, submittedBy: null } });
    render(withUser(<DetailPOBarang />, ['purchase-order.view', 'purchase-order.update']));
    await screen.findByText('Draf');
    expect(screen.getByText(/PO masih berupa draf/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Edit Draft PO' }).getAttribute('href')).toBe('/dashboard/purchasing/transaksi/buat-po-barang/edit-po/54');
  });

  it('shows cancellation details for cancelled POs', async () => {
    installFakeApi({ 'GET /api/v1/purchase-orders/54': { ...po, status: 'CANCELLED', cancelReason: 'Pesanan dibatalkan' } });
    render(withUser(<DetailPOBarang />, ['purchase-order.view']));
    await screen.findByText('Dibatalkan');
    expect(screen.getByText(/Alasan: Pesanan dibatalkan/)).toBeTruthy();
  });

  it.each([
    ['DRAFT', { submittedAt: null }, ['Edit Draft PO', 'Batalkan', 'Submit']],
    ['ISSUED', { barang: [{ ...po.barang[0], qtyReceived: 0, sisa: 1 }] }, ['Batalkan']],
    ['ISSUED', {}, []],
    ['PARTIALLY_RECEIVED', { barang: [{ ...po.barang[0], qtyReceived: 1, sisa: 2 }] }, ['Tutup sisa PO']],
    ['CLOSED', { closeReason: 'Supplier berhenti', closedAt: '2026-12-01T03:00:00Z' }, []],
  ])('shows the right buttons for %s %j', async (status, extra, buttons) => {
    installFakeApi({ 'GET /api/v1/purchase-orders/54': { ...po, status, ...extra } });
    render(withUser(<DetailPOBarang />, ['purchase-order.view', 'purchase-order.update', 'purchase-order.cancel']));
    await screen.findByText('PO-054');
    const shown = ['Edit Draft PO', 'Batalkan', 'Tutup sisa PO', 'Submit'].filter((name) => screen.queryByRole('button', { name }) || screen.queryByRole('link', { name }));
    expect(shown).toEqual(buttons);
    if (status === 'CLOSED') expect(screen.getByText(/Alasan: Supplier berhenti/)).toBeTruthy();
  });

  it('closes the rest of a partially received PO with a required reason', async () => {
    const partial = { ...po, status: 'PARTIALLY_RECEIVED', barang: [{ ...po.barang[0], jumlah: 5, qtyReceived: 2, sisa: 3 }] };
    const api = installFakeApi({ 'GET /api/v1/purchase-orders/54': partial, 'POST /api/v1/purchase-orders/54/close': { ...partial, status: 'CLOSED', closeReason: 'Supplier berhenti' } });
    render(withUser(<DetailPOBarang />, ['purchase-order.view', 'purchase-order.cancel']));
    fireEvent.click(await screen.findByRole('button', { name: 'Tutup sisa PO' }));
    expect(screen.getByText(/Triplex 4mm: sisa 3 Lembar/)).toBeTruthy();
    const confirm = screen.getAllByRole('button', { name: 'Tutup sisa PO' }).at(-1)!;
    expect(confirm).toHaveProperty('disabled', true);
    fireEvent.change(screen.getByLabelText('Alasan'), { target: { value: '  Supplier berhenti ' } });
    fireEvent.click(confirm);
    await waitFor(() => expect(api.calls('POST /api/v1/purchase-orders/54/close')).toHaveLength(1));
    expect(api.calls('POST /api/v1/purchase-orders/54/close')[0].body).toEqual({ reason: 'Supplier berhenti' });
  });
});
