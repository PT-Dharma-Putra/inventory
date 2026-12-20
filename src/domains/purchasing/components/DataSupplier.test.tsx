import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { installFakeApi, paged } from '@/test/fake-api';
import DataSupplier from './DataSupplier';
vi.mock('next/navigation', async () => (await import('@/test/next-navigation')).navMock('/dashboard/purchasing/data-supplier'));


const supplier = (id: number) => ({ id, code: `S${id}`, name: `Supplier ${id}`, bank: 'BCA', npwp: '1', phone: '08', address: 'Jl', pajak: 'PKP' });
const lastQ = (api: ReturnType<typeof installFakeApi>) => api.calls('GET /api/v1/suppliers').at(-1)!.query;

describe('purchasing DataSupplier', () => {
  it('sends the sort column and direction and returns to page 1', async () => {
    const api = installFakeApi({ 'GET /api/v1/suppliers': paged([supplier(1)], { total: 45 }) });
    render(<DataSupplier />);
    await screen.findByText('Supplier 1');
    expect(screen.getByRole('button', { name: 'Impor' }).querySelector('.lucide-file-down')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '3' }));
    await waitFor(() => expect(lastQ(api).get('page')).toBe('3'));
    fireEvent.click(screen.getByRole('button', { name: /Nama Supplier/ }));
    await waitFor(() => expect(lastQ(api).get('sortBy')).toBe('name'));
    expect(lastQ(api).get('sortDir')).toBe('asc');
    expect(lastQ(api).get('page')).toBe('1');
  });

  it('has no No column, Pajak filter, inline edit, or Aksi column (actions live in the detail sheet)', async () => {
    installFakeApi({ 'GET /api/v1/suppliers': paged([supplier(1)]) });
    render(<DataSupplier />);
    await screen.findByText('Supplier 1');
    expect([...screen.getAllByRole('columnheader')].map((h) => h.textContent)).toEqual(
      ['Nama Supplier', 'Bank', 'NPWP', 'Pajak', 'PIC', 'Kontak', 'Alamat'],
    );
    expect(screen.queryByLabelText('Filter pajak')).toBeNull();
    expect(screen.queryByText('Mode Edit')).toBeNull();
  });

  it('menyebut kolom wajib yang kosong, menandainya dan memfokuskan yang pertama', async () => {
    installFakeApi({ 'GET /api/v1/suppliers': paged([supplier(1)]) });
    render(<DataSupplier />);
    await screen.findByText('Supplier 1');
    fireEvent.click(screen.getByRole('button', { name: /^Tambah/ }));
    fireEvent.change(await screen.findByLabelText(/^kode supplier/i), { target: { value: 'S9' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    expect(await screen.findByText('Lengkapi: Nama supplier, Jenis bank, NPWP, Nomor kontak, Alamat.')).not.toBeNull();
    const nama = screen.getByLabelText(/^nama supplier/i);
    expect(nama.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByLabelText(/^kode supplier/i).getAttribute('aria-invalid')).toBe('false');
    expect(document.activeElement).toBe(nama);
  });

  it('shows the PIC column and a dash when the supplier has no PIC', async () => {
    installFakeApi({
      'GET /api/v1/suppliers': paged([{ ...supplier(1), pic: 'Budi' }, supplier(2)]),
    });
    render(<DataSupplier />);
    await screen.findByText('Supplier 1');
    const row1 = screen.getByText('Supplier 1').closest('tr')!;
    const row2 = screen.getByText('Supplier 2').closest('tr')!;
    expect(row1.querySelectorAll('td')[4].textContent).toBe('Budi');
    expect(row2.querySelectorAll('td')[4].textContent).toBe('-');
  });

  it('steps back a page when the last row of the last page is deleted', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    let total = 21;
    const api = installFakeApi({
      'GET /api/v1/suppliers': (req: { query: URLSearchParams }) =>
        paged(req.query.get('page') === '2' && total === 21 ? [supplier(21)] : [supplier(1)], { total }),
      'DELETE /api/v1/suppliers/21': () => { total = 20; return null; },
    });
    render(<DataSupplier />);
    await screen.findByText('Supplier 1');
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    await screen.findByText('Supplier 21');
    fireEvent.click(screen.getByText('Supplier 21'));
    fireEvent.click(screen.getByRole('button', { name: 'Hapus' }));
    await waitFor(() => expect(lastQ(api).get('page')).toBe('1'));
    expect(await screen.findByText('Supplier 1')).not.toBeNull();
  });
});
