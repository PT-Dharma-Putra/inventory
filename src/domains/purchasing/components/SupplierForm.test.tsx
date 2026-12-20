import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { installFakeApi, paged, fail } from '@/test/fake-api';
import { withUser } from '@/test/as-user';
import Purchasing from './DataSupplier';
import Superadmin from '@/domains/superadmin/components/DataSupplier';

vi.mock('next/navigation', async () => (await import('@/test/next-navigation')).navMock('/dashboard'));

const supplier = { id: 7, code: 'S7', name: 'PT Contoh', bank: 'BCA', npwp: '123', pic: 'Andi', phone: '0812', address: 'Jl. Lama\nBlok A', pajak: 'PKP' };
const address = 'Jl. Baru No. 20\nBlok B, Gudang 2';
const change = (placeholder: string, value: string) => fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });

for (const [division, Page] of [['Purchasing', Purchasing], ['Superadmin', Superadmin]] as const) {
  describe(`Form Supplier ${division}`, () => {
    it.each([
      [[], ['Detail barang']],
      [['supplier.update'], ['Detail barang', 'Edit']],
      [['supplier.delete'], ['Detail barang', 'Hapus']],
      [['supplier.update', 'supplier.delete'], ['Detail barang', 'Edit', 'Hapus']],
    ])('menampilkan aksi di panel detail sesuai permission %j dan tautan khusus divisi', async (permissions, labels) => {
      installFakeApi({ 'GET /api/v1/suppliers': paged([supplier]) });
      render(withUser(<Page />, ['supplier.view', ...permissions]));
      expect(screen.queryByRole('button', { name: 'Aksi PT Contoh' })).toBeNull();
      fireEvent.click(await screen.findByText('PT Contoh'));
      const footer = within((await screen.findByRole('dialog')).querySelector('footer')!);
      const actions = [...footer.queryAllByRole('link'), ...footer.queryAllByRole('button')].map((action) => action.textContent);
      expect(actions.sort()).toEqual([...labels].sort());
      const base = division.toLowerCase();
      expect(footer.getByRole('link', { name: 'Detail barang' }).getAttribute('href')).toBe(`/dashboard/${base}/master/data-supplier/7/detail?from=${base}`);
    });

    it('menyimpan alamat multiline dari textarea dan pajak yang dipilih lewat radio button', async () => {
      const api = installFakeApi({ 'GET /api/v1/suppliers': paged([]), 'POST /api/v1/suppliers': supplier });
      render(withUser(<Page />, ['supplier.view', 'supplier.create']));
      fireEvent.click(screen.getByRole('button', { name: 'Tambah data' }));
      const tax = within(screen.getByRole('group', { name: 'Pajak vendor' }));
      expect(tax.getByRole('radio', { name: 'Non PKP', checked: true })).toBeTruthy();
      expect(tax.getByRole('radio', { name: 'PKP', checked: false })).toBeTruthy();
      expect(tax.queryByRole('combobox')).toBeNull();
      fireEvent.click(tax.getByRole('radio', { name: 'PKP' }));
      expect(tax.getByRole('radio', { name: 'PKP', checked: true })).toBeTruthy();
      expect(tax.getByRole('radio', { name: 'Non PKP', checked: false })).toBeTruthy();
      expect(api.calls('POST /api/v1/suppliers')).toHaveLength(0);
      const textarea = screen.getByRole('textbox', { name: 'Alamat' });
      expect(textarea.tagName).toBe('TEXTAREA');
      expect(textarea).toHaveProperty('maxLength', 255);
      change('Masukkan kode supplier', 'S7');
      change('Masukkan nama supplier', 'PT Contoh');
      change('Masukkan nama bank', 'BCA');
      change('Masukkan NPWP', '123');
      change('Masukkan nama PIC', 'Budi');
      change('Masukkan nomor kontak', '0812');
      fireEvent.change(textarea, { target: { value: address } });
      fireEvent.click(screen.getByRole('button', { name: 'Simpan' }));
      await waitFor(() => expect(api.calls('POST /api/v1/suppliers')).toHaveLength(1));
      expect(api.calls('POST /api/v1/suppliers')[0].body).toEqual({ code: 'S7', name: 'PT Contoh', bank: 'BCA', npwp: '123', pic: 'Budi', phone: '0812', address, pajak: 'PKP' });
    });

    it('membuka pilihan pajak dan alamat tersimpan lalu menyimpan perubahan melalui PUT', async () => {
      const api = installFakeApi({ 'GET /api/v1/suppliers': paged([supplier]), 'PUT /api/v1/suppliers/7': supplier });
      render(withUser(<Page />, ['supplier.view', 'supplier.update']));
      fireEvent.click(await screen.findByText('PT Contoh'));
      fireEvent.click(await screen.findByRole('button', { name: 'Edit' }));
      const tax = within(screen.getByRole('group', { name: 'Pajak vendor' }));
      expect(tax.getByRole('radio', { name: 'PKP', checked: true })).toBeTruthy();
      expect(screen.getByRole('textbox', { name: 'Alamat' })).toHaveProperty('value', supplier.address);
      expect(screen.getByPlaceholderText('Masukkan nama PIC')).toHaveProperty('value', supplier.pic);
      expect(screen.getByPlaceholderText('Masukkan nomor kontak')).toHaveProperty('value', supplier.phone);
      fireEvent.click(tax.getByRole('radio', { name: 'Non PKP' }));
      expect(tax.getByRole('radio', { name: 'PKP', checked: false })).toBeTruthy();
      change('Masukkan nama PIC', 'Rina');
      change('Masukkan nomor kontak', '0813');
      fireEvent.change(screen.getByRole('textbox', { name: 'Alamat' }), { target: { value: address } });
      fireEvent.click(screen.getByRole('button', { name: 'Simpan' }));
      await waitFor(() => expect(api.calls('PUT /api/v1/suppliers/7')).toHaveLength(1));
      expect(api.calls('PUT /api/v1/suppliers/7')[0].body).toMatchObject({ pic: 'Rina', phone: '0813', address, pajak: 'NON_PKP' });
      expect(api.calls('POST /api/v1/suppliers')).toHaveLength(0);
    });

    it('mempertahankan alamat dan pajak pilihan ketika penyimpanan gagal', async () => {
      installFakeApi({ 'GET /api/v1/suppliers': paged([supplier]), 'PUT /api/v1/suppliers/7': fail(500, 'Supplier gagal disimpan') });
      render(withUser(<Page />, ['supplier.view', 'supplier.update']));
      fireEvent.click(await screen.findByText('PT Contoh'));
      fireEvent.click(await screen.findByRole('button', { name: 'Edit' }));
      const tax = within(screen.getByRole('group', { name: 'Pajak vendor' }));
      fireEvent.click(tax.getByRole('radio', { name: 'Non PKP' }));
      fireEvent.change(screen.getByRole('textbox', { name: 'Alamat' }), { target: { value: address } });
      fireEvent.click(screen.getByRole('button', { name: 'Simpan' }));
      await screen.findByText('Supplier gagal disimpan');
      expect(screen.getByRole('textbox', { name: 'Alamat' })).toHaveProperty('value', address);
      expect(tax.getByRole('radio', { name: 'Non PKP', checked: true })).toBeTruthy();
    });
  });
}
