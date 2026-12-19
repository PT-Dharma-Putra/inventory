import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { installFakeApi, fail, paged, type FakeRequest } from '@/test/fake-api';
import ProfilPerusahaan from './ProfilPerusahaan';

const profile = { name: 'PT Maju', npwp: '11.222', address: 'Jl Raya 1', phone: '', directorName: 'Yosef Boyke Dharma', directorTitle: 'Direktur Utama', poPic: { userId: 3, fullName: 'Betty', phone: '83104928042', inactive: false } };
const users = paged([{ id: 3, username: 'betty', fullName: 'Betty', phone: '83104928042' }, { id: 4, username: 'andi', fullName: null, phone: null }]);

describe('Profil Perusahaan', () => {
  it('saves the director and the PIC user id, and clears the PIC with null', async () => {
    const api = installFakeApi({
      'GET /api/v1/company-profile': profile,
      'PUT /api/v1/company-profile': (req: FakeRequest) => ({ ...profile, directorName: (req.body as { directorName: string }).directorName, poPic: null }),
      'GET /api/v1/superadmin/users': users,
    });
    render(<ProfilPerusahaan />);
    const name = await screen.findByLabelText('Nama direktur');
    expect((name as HTMLInputElement).value).toBe('Yosef Boyke Dharma');
    fireEvent.change(name, { target: { value: 'Budi Santoso' } });
    fireEvent.change(screen.getByLabelText('Alamat'), { target: { value: ' Jl Baru 2 ' } });

    fireEvent.focus(screen.getByRole('combobox', { name: 'PIC pemesan' }));
    fireEvent.click(await screen.findByRole('option', { name: 'Tanpa PIC' }));
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }));

    expect(await screen.findByText('Tersimpan')).toBeTruthy();
    expect(api.calls('PUT /api/v1/company-profile')[0].body).toEqual({ name: 'PT Maju', npwp: '11.222', address: 'Jl Baru 2', phone: '', directorName: 'Budi Santoso', directorTitle: 'Direktur Utama', poPicUserId: null });
    expect(screen.getByText('PIC pemesan belum dipilih.')).toBeTruthy();
  });

  it('warns when the saved PIC was deleted and shows the server error on the PIC field', async () => {
    installFakeApi({
      'GET /api/v1/company-profile': { ...profile, poPic: { ...profile.poPic, inactive: true } },
      'PUT /api/v1/company-profile': fail(400, 'Validasi gagal', { poPicUserId: ['PIC tidak aktif'] }),
      'GET /api/v1/superadmin/users': users,
    });
    render(<ProfilPerusahaan />);
    await screen.findByText('PIC sudah dihapus, pilih ulang.');
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    expect((await screen.findAllByRole('alert')).map((a) => a.textContent)).toContain('PIC tidak aktif');
  });
});
