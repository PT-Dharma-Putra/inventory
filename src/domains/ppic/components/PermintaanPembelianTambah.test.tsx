import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { pickDate, pickOption } from '@/test/pick-option';
import { fail, installFakeApi, paged } from '@/test/fake-api';
import Form from './PermintaanPembelianTambah';
import PermintaanPembelianPengajuanPpic from './PermintaanPembelianPengajuanPpic';
import { permintaan_pembelian_path, type PermintaanPembelian } from '../data/pembelian';
import GudangForm from '@/domains/inventory/components/PermintaanPembelianTambah';
import { AuthUserProvider } from '@/domains/auth/user-context';
import type { AuthUser } from '@/domains/auth/types';

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
const cetak = vi.hoisted(() => ({ cetakLaporan: vi.fn(async () => {}) }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, back: vi.fn() }) }));
vi.mock('@/shared/lib/print-laporan', () => ({ cetakLaporan: cetak.cetakLaporan, tungguGambarCetak: vi.fn() }));
const basePath = '/dashboard/gudang/transaksi/permintaan-pembelian';
const existing: PermintaanPembelian = {
  id: 7, tanggal: '2026-11-09', permintaan: 'Bahan', status: 'Belum Disetujui', statusApi: 'pending', bagian: 'Gudang', nama: 'Fauzi', jabatan: 'Staff', periode: 'November 2026', catatan: 'Penting',
  barang: [{ namaBarang: 'Paku', qty: 5, satuan: 'Kg', kategori: 'Kayu', proyek: 'Hotel', noSpk: 'SPK-1', supplier: 'PT Bahan', tanggal: '2026-11-09', keterangan: 'Segera', deadlineTanggal: '2026-11-20' }],
};
const routes = {
  'GET /api/v1/items/categories': [{ id: 1, name: 'Kayu' }, { id: 2, name: 'Besi' }],
  'GET /api/v1/items/units': [{ id: 1, name: 'Kg' }, { id: 2, name: 'Kaleng' }, { id: 3, name: 'lembar' }],
  'GET /api/v1/items': paged([]),
  'GET /api/v1/tracking/clients': [{ client: 'Client' }],
  'GET /api/v1/tracking/spk': [{ noSpk: 'SPK-1', client: 'Client', projectName: 'Hotel' }],
  'GET /api/v1/tracking/spk/SPK-1': { noSpk: 'SPK-1', client: 'Client', products: [{ name: 'Hotel' }] },
};
const change = (name: string, value: string) => fireEvent.change(screen.getByLabelText(name), { target: { value } });
const pilihSearchable = async (name: string, option: string) => {
  fireEvent.click(screen.getByRole('combobox', { name }));
  fireEvent.click(await screen.findByRole('option', { name: option }));
};
// Kolom Kategori hanya ada di form Gudang.
const isiKategori = async (row: number, name = 'Kayu') => {
  if (screen.queryByRole('combobox', { name: `Kategori baris ${row}` })) await pilihSearchable(`Kategori baris ${row}`, name);
};
// Satuan barang baru Gudang dipilih dari master; form PPIC mengisi teks bebas.
const isiSatuan = async (row: number, name: string) => {
  const name_ = `Satuan baris ${row}`;
  if (screen.queryByRole('combobox', { name: name_ })) await pilihSearchable(name_, name);
  else fireEvent.change(screen.getByLabelText(name_), { target: { value: name } });
};
const barisTeks = (n: number) => screen.getByLabelText(`Nama barang baris ${n}`).closest('tr')!.textContent;
// Periksa membuka preview; baru konfirmasi yang menyimpan.
const periksa = () => fireEvent.click(screen.getByRole('button', { name: 'Periksa' }));
const kirim = async (konfirmasi: 'ajukan' | 'simpan' = 'ajukan') => {
  periksa();
  fireEvent.click(await screen.findByRole('button', { name: `Konfirmasi ${konfirmasi}` }));
};
const chooseProject = async (row: number, name: string) => {
  fireEvent.click(screen.getByRole('combobox', { name: `Proyek baris ${row}` }));
  fireEvent.click(await screen.findByRole('option', { name }));
};
beforeEach(() => { push.mockReset(); cetak.cetakLaporan.mockClear(); });

describe('default pemohon Gudang dari akun login', () => {
  const user: AuthUser = { id: 9, username: 'imel', email: 'imel@x.id', fullName: 'imel', position: 'Koordinator Inventory', roleId: 2, roleName: 'Koordinator Inventory', isSuperadmin: false, domainCode: 'inventory', permissions: ['purchase-request.create'] };

  it('menampilkan identitas akun sebagai teks ringkas, bukan kolom isian', () => {
    installFakeApi(routes);
    render(<AuthUserProvider user={user}><GudangForm /></AuthUserProvider>);
    expect(screen.getByText('Nama:').nextElementSibling?.textContent).toBe('imel');
    expect(screen.getByText('Jabatan:').nextElementSibling?.textContent).toBe('Koordinator Inventory');
    expect(screen.getByText('Bagian / Sub bagian:').nextElementSibling?.textContent).toBe('Gudang');
    expect(screen.getByText('Tanggal pengajuan').tagName).toBe('LABEL');
  });

  it('langsung mengisi bagian, username, dan role, lalu mengirimkannya tanpa memilih ulang', async () => {
    const api = installFakeApi({ ...routes, 'POST /api/v1/approvals': { id: 8 } });
    render(<AuthUserProvider user={user}><GudangForm /></AuthUserProvider>);
    change('Nama barang baris 1', 'Paku');
    change('Jumlah baris 1', '5');
    await isiSatuan(1, 'Kg');
    await isiKategori(1);
    await chooseProject(1, 'Client');
    await kirim();
    await waitFor(() => expect(api.calls('POST /api/v1/approvals')).toHaveLength(1));
    expect(api.calls('POST /api/v1/approvals')[0].body).toMatchObject({ payload: { bagian: 'Gudang', namaPemohon: 'imel', jabatan: 'Koordinator Inventory' } });
    await waitFor(() => expect(push).toHaveBeenCalledWith(basePath));
  });

  it('mengambil bagian dari divisi akun, dengan Gudang sebagai default jika divisi kosong', () => {
    installFakeApi(routes);
    const bagian = () => screen.getByText('Bagian / Sub bagian:').nextElementSibling?.textContent;
    const view = render(<AuthUserProvider user={{ ...user, domainCode: 'gudang-barang-jadi' }}><GudangForm /></AuthUserProvider>);
    expect(bagian()).toBe('Gudang Barang Jadi');
    view.unmount();
    render(<AuthUserProvider user={{ ...user, domainCode: null }}><GudangForm /></AuthUserProvider>);
    expect(bagian()).toBe('Gudang');
  });

  it('memakai identitas profil (nama, jabatan, bagian) bila akun memilikinya', () => {
    installFakeApi(routes);
    render(<AuthUserProvider user={{ ...user, fullName: 'Imelda', position: 'Koordinator Gudang', department: 'Gudang Bahan Baku' }}><GudangForm /></AuthUserProvider>);
    for (const [label, value] of [['Bagian / Sub bagian:', 'Gudang Bahan Baku'], ['Nama:', 'Imelda'], ['Jabatan:', 'Koordinator Gudang']]) {
      expect(screen.getByText(label).nextElementSibling?.textContent).toBe(value);
    }
    expect(screen.queryByRole('combobox', { name: 'Nama pemohon' })).toBeNull();
  });

  it('mempertahankan identitas permintaan lama ketika diedit meskipun ada default akun', () => {
    installFakeApi(routes);
    render(<AuthUserProvider user={user}><Form permintaan={existing} basePath={basePath} editing readOnlyPemohon initialPemohon={{ bagian: 'Produksi', namaPemohon: user.username, jabatan: user.roleName }} /></AuthUserProvider>);
    expect(screen.getByText('Bagian / Sub bagian:').nextElementSibling?.textContent).toBe('Gudang');
    expect(screen.getByText('Nama:').nextElementSibling?.textContent).toBe('Fauzi');
    expect(screen.getByText('Jabatan:').nextElementSibling?.textContent).toBe('Staff');
  });

  it('form PPIC tetap memakai pilihan awal tanpa default Gudang', () => {
    installFakeApi(routes);
    render(<AuthUserProvider user={user}><Form /></AuthUserProvider>);
    for (const [field, placeholder] of [['Bagian / Sub Bagian', 'Pilih bagian / sub bagian'], ['Nama pemohon', 'Pilih nama'], ['Jabatan', 'Pilih jabatan']]) {
      expect(screen.getByRole('combobox', { name: field }).textContent).toContain(placeholder);
    }
  });
});

describe('purchase request form', () => {
  it('halaman tambah PPIC menampilkan form dengan identitas terisi otomatis dari akun', () => {
    installFakeApi(routes);
    const ppicUser: AuthUser = { id: 12, username: 'ppic', email: 'ppic@x.id', roleId: 3, fullName: 'ppic', position: 'Staff PPIC', roleName: 'Staff PPIC', isSuperadmin: false, domainCode: 'ppic', permissions: ['purchase-request.create'] };
    render(<AuthUserProvider user={ppicUser}><PermintaanPembelianPengajuanPpic /></AuthUserProvider>);
    expect(screen.getByLabelText('Nama barang baris 1')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Periksa' })).toBeTruthy();
    for (const [label, value] of [['Bagian / Sub bagian:', 'PPIC'], ['Nama:', 'ppic'], ['Jabatan:', 'Staff PPIC']]) {
      expect(screen.getByText(label).nextElementSibling?.textContent).toBe(value);
    }
  });

  it('pengajuan PPIC menerima persetujuan otomatis dari backend tanpa mengirim keputusan kedua', async () => {
    const ppicUser: AuthUser = { id: 12, username: 'ppic', email: 'ppic@x.id', roleId: 3, fullName: 'ppic', position: 'Staff PPIC', roleName: 'Staff PPIC', isSuperadmin: false, domainCode: 'ppic', permissions: ['purchase-request.create'] };
    const api = installFakeApi({ ...routes, 'POST /api/v1/approvals': { id: 8, type: 'purchase-request', status: 'pending', currentStepOrder: 2 } });
    render(<AuthUserProvider user={ppicUser}><PermintaanPembelianPengajuanPpic /></AuthUserProvider>);
    change('Nama barang baris 1', 'Paku');
    change('Jumlah baris 1', '5');
    await isiSatuan(1, 'Kg');
    await isiKategori(1);
    await chooseProject(1, 'Client');
    await kirim();
    await waitFor(() => expect(push).toHaveBeenCalledWith(permintaan_pembelian_path));
    expect(api.calls('POST /api/v1/approvals')).toHaveLength(1);
    expect(api.calls('POST /api/v1/approvals')[0].body).toMatchObject({ payload: { bagian: 'PPIC', namaPemohon: 'ppic', jabatan: 'Staff PPIC' } });
    expect(api.calls('POST /api/v1/approvals/8/approve')).toHaveLength(0);
  });

  it('submits the photo fields in a new request, omitting blank rows', async () => {
    const api = installFakeApi({ ...routes, 'POST /api/v1/approvals': { id: 8 } });
    render(<Form basePath={basePath} />);
    await pickOption('Bagian / Sub Bagian', 'Gudang');
    await pickOption('Nama pemohon', 'Fauzi');
    await pickOption('Jabatan', 'Staff');
    await pickDate('Tanggal pengajuan', '2026-11-09');
    expect(screen.queryByLabelText('Periode')).toBeNull();
    change('Nama barang baris 1', 'Paku');
    change('Jumlah baris 1', '5');
    await isiSatuan(1, 'Kg');
    await isiKategori(1);
    await chooseProject(1, 'Client');
    change('Keterangan baris 1', 'Segera');
    expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual(['No', 'Nama barang', 'Stok', 'Jumlah', 'Satuan', 'Kategori', 'Proyek', 'No. SPK', 'Keterangan', 'Hapus']);
    expect(screen.queryByRole('combobox', { name: 'Client' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'No SPK' })).toBeNull();
    await kirim();
    await waitFor(() => expect(api.calls('POST /api/v1/approvals')).toHaveLength(1));
    expect(api.calls('POST /api/v1/approvals')[0].body).toEqual({ type: 'purchase-request', payload: {
      bagian: 'Gudang', namaPemohon: 'Fauzi', jabatan: 'Staff', tanggalPengajuan: '2026-11-09',
      items: [{ namaBarang: 'Paku', qty: 5, satuan: 'Kg', kategori: 'Kayu', proyek: 'Client', noSpk: undefined, supplier: undefined, tanggal: undefined, keterangan: 'Segera', deadlineTanggal: undefined }],
    } });
    await waitFor(() => expect(push).toHaveBeenCalledWith(basePath));
  });

  it.each([['PPIC', Form], ['Gudang', GudangForm]] as const)('loads unique client names from Daftar Proyek and supports searching in %s', async (_division, Component) => {
    const api = installFakeApi({ ...routes, 'GET /api/v1/tracking/spk': [
      { noSpk: 'SPK-1', client: 'PT MAJU JAYA', projectName: 'Hotel' },
      { noSpk: 'SPK-2', client: ' PT MAJU JAYA ', projectName: 'Hotel Lain' },
      { noSpk: 'SPK-3', client: 'CV SINAR ABADI', projectName: 'Kantor' },
      { noSpk: 'SPK-4', client: '', projectName: 'Proyek Tanpa Client' },
      { noSpk: 'SPK-5', client: ' - ', projectName: 'Proyek Lain' },
    ] });
    render(<Component />);
    fireEvent.click(screen.getByRole('combobox', { name: 'Proyek baris 1' }));
    await screen.findByRole('option', { name: 'PT MAJU JAYA' });
    expect(screen.getAllByRole('option', { name: 'PT MAJU JAYA' })).toHaveLength(1);
    expect(within(screen.getByRole('listbox')).getAllByRole('option').map((option) => option.textContent)).toEqual(['CV SINAR ABADI', 'PT MAJU JAYA']);
    expect(screen.queryByRole('option', { name: 'Hotel' })).toBeNull();
    fireEvent.change(screen.getByRole('combobox', { name: 'Proyek baris 1' }), { target: { value: 'SINAR' } });
    expect(screen.queryByRole('option', { name: 'PT MAJU JAYA' })).toBeNull();
    fireEvent.click(screen.getByRole('option', { name: 'CV SINAR ABADI' }));
    expect((screen.getByRole('combobox', { name: 'Proyek baris 1' }) as HTMLInputElement).value).toBe('CV SINAR ABADI');
    expect(api.calls('GET /api/v1/tracking/spk')).toHaveLength(1);
    expect(api.calls('GET /api/v1/tracking/spk')[0].query.has('limit')).toBe(false);
  });

  it('memilih No. SPK milik proyek, menampilkan detailnya, dan mengirimnya', async () => {
    const api = installFakeApi({ ...routes, 'GET /api/v1/tracking/spk': [
      { noSpk: 'SPK-1', client: 'Client', projectName: 'Hotel' },
      { noSpk: 'SPK-9', client: 'Lain', projectName: 'Kantor' },
    ], 'PUT /api/v1/approvals/7': null });
    render(<Form permintaan={{ ...existing, barang: [{ ...existing.barang[0], proyek: 'Client', noSpk: '' }] }} basePath={basePath} editing />);
    fireEvent.click(screen.getByRole('combobox', { name: 'No. SPK baris 1' }));
    fireEvent.click(await screen.findByRole('option', { name: 'SPK-1' }));
    expect(screen.queryByRole('option', { name: 'SPK-9' })).toBeNull();
    expect(screen.getByText('Hotel')).toBeTruthy();
    await kirim('simpan');
    await waitFor(() => expect(api.calls('PUT /api/v1/approvals/7')).toHaveLength(1));
    expect(api.calls('PUT /api/v1/approvals/7')[0].body).toMatchObject({ payload: { items: [{ noSpk: 'SPK-1' }] } });
  });

  it('preserves a saved project no longer present in Daftar Proyek', async () => {
    const api = installFakeApi({ ...routes, 'PUT /api/v1/approvals/7': null });
    render(<Form permintaan={{ ...existing, barang: [{ ...existing.barang[0], proyek: 'Proyek lama' }] }} basePath={basePath} editing />);
    expect((screen.getByRole('combobox', { name: 'Proyek baris 1' }) as HTMLInputElement).value).toBe('Proyek lama');
    await kirim('simpan');
    await waitFor(() => expect(api.calls('PUT /api/v1/approvals/7')).toHaveLength(1));
    expect(api.calls('PUT /api/v1/approvals/7')[0].body).toMatchObject({ payload: { items: [{ proyek: 'Proyek lama', noSpk: 'SPK-1' }] } });
  });

  it('changes only the selected row project and clears its previous SPK', async () => {
    const api = installFakeApi({ ...routes,
      'GET /api/v1/tracking/spk': [{ noSpk: 'SPK-2', client: 'CV SINAR ABADI', projectName: 'Kantor' }],
      'PUT /api/v1/approvals/7': null,
    });
    render(<Form permintaan={{ ...existing, barang: [existing.barang[0], { ...existing.barang[0], namaBarang: 'Lem' }] }} basePath={basePath} editing />);
    await chooseProject(1, 'CV SINAR ABADI');
    expect((screen.getByRole('combobox', { name: 'Proyek baris 2' }) as HTMLInputElement).value).toBe('Hotel');
    await kirim('simpan');
    await waitFor(() => expect(api.calls('PUT /api/v1/approvals/7')).toHaveLength(1));
    const body = api.calls('PUT /api/v1/approvals/7')[0].body as { payload: { items: Record<string, unknown>[] } };
    expect(body.payload.items[0].proyek).toBe('CV SINAR ABADI');
    expect(body.payload.items[0]).not.toHaveProperty('noSpk');
    expect(body.payload.items[1]).toMatchObject({ proyek: 'Hotel', noSpk: 'SPK-1' });
  });

  it('shows an empty state when Daftar Proyek has no usable names', async () => {
    installFakeApi({ ...routes, 'GET /api/v1/tracking/spk': [{ noSpk: 'SPK-1', client: '', projectName: 'Hotel' }] });
    render(<Form basePath={basePath} />);
    fireEvent.click(screen.getByRole('combobox', { name: 'Proyek baris 1' }));
    await screen.findByText('Belum ada proyek tersedia.');
    expect(screen.queryByRole('option', { name: 'SPK-1' })).toBeNull();
  });

  it('shows project loading errors', async () => {
    installFakeApi({ ...routes, 'GET /api/v1/tracking/spk': fail(500, 'Tracking tidak tersedia') });
    render(<Form basePath={basePath} />);
    expect((await screen.findByRole('alert')).textContent).toBe('Tracking tidak tersedia');
  });

  it('provides dropdown choices for the three required requester fields', async () => {
    installFakeApi(routes);
    render(<Form basePath={basePath} />);
    for (const [name, choice] of [['Bagian / Sub Bagian', 'Gudang'], ['Nama pemohon', 'Fauzi'], ['Jabatan', 'Staff']]) {
      await pickOption(name, choice);
      expect(screen.getByRole('combobox', { name }).textContent).toContain(choice);
    }
  });

  it('preserves existing requester values outside the dummy choices during editing', async () => {
    const api = installFakeApi({ ...routes, 'PUT /api/v1/approvals/7': null });
    render(<Form permintaan={{ ...existing, bagian: 'Maintenance', nama: 'Rina', jabatan: 'Teknisi' }} basePath={basePath} editing />);
    for (const [name, value] of [['Bagian / Sub Bagian', 'Maintenance'], ['Nama pemohon', 'Rina'], ['Jabatan', 'Teknisi']]) {
      expect(screen.getByRole('combobox', { name }).textContent).toContain(value);
    }
    await kirim('simpan');
    await waitFor(() => expect(api.calls('PUT /api/v1/approvals/7')).toHaveLength(1));
    expect(api.calls('PUT /api/v1/approvals/7')[0].body).toMatchObject({
      payload: { bagian: 'Maintenance', namaPemohon: 'Rina', jabatan: 'Teknisi' },
    });
  });

  it('edits the same request, preserves fields, and returns to the Gudang list', async () => {
    const api = installFakeApi({ ...routes, 'PUT /api/v1/approvals/7': null });
    render(<Form permintaan={existing} basePath={basePath} editing />);
    expect(screen.queryByLabelText('Dikirim Tanggal baris 1')).toBeNull();
    change('Keterangan baris 1', 'Tambahan');
    await kirim('simpan');
    await waitFor(() => expect(api.calls('PUT /api/v1/approvals/7')).toHaveLength(1));
    const expectedItem = { ...existing.barang[0], keterangan: 'Tambahan' };
    delete expectedItem.supplier;
    expect(api.calls('PUT /api/v1/approvals/7')[0].body).toMatchObject({ payload: { periode: 'November 2026', notes: 'Penting', items: [expectedItem] } });
    expect(api.calls('POST /api/v1/approvals')).toHaveLength(0);
    await waitFor(() => expect(push).toHaveBeenCalledWith(basePath));
  });

  it('removes an item from the edited request without submitting its cleared fields', async () => {
    const api = installFakeApi({ ...routes, 'PUT /api/v1/approvals/7': null });
    render(<Form permintaan={{ ...existing, barang: [...existing.barang, { ...existing.barang[0], namaBarang: 'Lem' }] }} basePath={basePath} editing />);
    fireEvent.click(screen.getByRole('button', { name: 'Hapus baris 1' }));
    expect(screen.queryByLabelText('Nama barang baris 2')).toBeNull();
    expect((screen.getByLabelText('Nama barang baris 1') as HTMLInputElement).value).toBe('Lem');
    await kirim('simpan');
    await waitFor(() => expect(api.calls('PUT /api/v1/approvals/7')).toHaveLength(1));
    expect(api.calls('PUT /api/v1/approvals/7')[0].body).toMatchObject({ payload: { items: [{ namaBarang: 'Lem' }] } });
  });

  it.each([['PPIC', undefined], ['Gudang', basePath]])('menghapus baris tengah beserta isinya dan mempertahankan rincian lainnya di %s', async (_division, path) => {
    const api = installFakeApi({ ...routes, 'PUT /api/v1/approvals/7': null });
    render(<Form permintaan={{ ...existing, barang: [existing.barang[0], { ...existing.barang[0], namaBarang: 'Lem' }, { ...existing.barang[0], namaBarang: 'Cat', qty: 12, satuan: 'Kaleng', proyek: 'Kantor', keterangan: 'Biru' }] }} basePath={path} editing />);
    fireEvent.focus(screen.getByLabelText('Nama barang baris 3'));
    fireEvent.click(screen.getByRole('button', { name: 'Hapus baris 2' }));
    expect(screen.getAllByRole('row')).toHaveLength(3);
    expect(screen.queryByLabelText('Nama barang baris 3')).toBeNull();
    expect(document.getElementById('dropdown-autocomplete-barang')).toBeNull();
    expect((screen.getByLabelText('Nama barang baris 1') as HTMLInputElement).value).toBe('Paku');
    expect((screen.getByLabelText('Nama barang baris 2') as HTMLInputElement).value).toBe('Cat');
    expect((screen.getByLabelText('Jumlah baris 2') as HTMLInputElement).value).toBe('12');
    expect((screen.getByLabelText('Satuan baris 2') as HTMLInputElement).value).toBe('Kaleng');
    expect((screen.getByRole('combobox', { name: 'Proyek baris 2' }) as HTMLInputElement).value).toBe('Kantor');
    expect((screen.getByLabelText('Keterangan baris 2') as HTMLInputElement).value).toBe('Biru');
    expect(screen.getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('cell')[0].textContent)).toEqual(['1', '2']);
    await kirim('simpan');
    await waitFor(() => expect(api.calls('PUT /api/v1/approvals/7')).toHaveLength(1));
    expect(api.calls('PUT /api/v1/approvals/7')[0].body).toMatchObject({ payload: { items: [{ namaBarang: 'Paku' }, { namaBarang: 'Cat', qty: 12, satuan: 'Kaleng', proyek: 'Kantor', keterangan: 'Biru' }] } });
  });

  it.each([['PPIC', undefined], ['Gudang', basePath]])('menghapus baris terakhir dan bisa menambah serta menyimpan baris baru di %s', async (_division, path) => {
    const api = installFakeApi({ ...routes, 'PUT /api/v1/approvals/7': null });
    render(<Form permintaan={existing} basePath={path} editing />);
    fireEvent.click(screen.getByRole('button', { name: 'Hapus baris 1' }));
    expect(screen.queryByLabelText('Nama barang baris 1')).toBeNull();
    expect(screen.queryByRole('button', { name: /Hapus baris/ })).toBeNull();
    expect(screen.getAllByRole('row')).toHaveLength(1);
    periksa();
    expect(screen.getByText('Lengkapi semua kolom di setiap baris barang yang dipakai (Jumlah minimal 1).')).toBeTruthy();
    expect(api.calls('PUT /api/v1/approvals/7')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: '+ Baris' }));
    expect((screen.getByLabelText('Nama barang baris 1') as HTMLInputElement).value).toBe('');
    change('Nama barang baris 1', 'Cat');
    change('Jumlah baris 1', '2');
    await isiSatuan(1, 'Kaleng');
    await isiKategori(1);
    await chooseProject(1, 'Client');
    await kirim('simpan');
    await waitFor(() => expect(api.calls('PUT /api/v1/approvals/7')).toHaveLength(1));
    expect(api.calls('PUT /api/v1/approvals/7')[0].body).toMatchObject({ payload: { items: [{ namaBarang: 'Cat', qty: 2, satuan: 'Kaleng', proyek: 'Client' }] } });
    await waitFor(() => expect(push).toHaveBeenCalledWith(path ?? permintaan_pembelian_path));
  });

  it('retains changes and displays the server error when saving fails', async () => {
    installFakeApi({ ...routes, 'PUT /api/v1/approvals/7': fail(400, 'Permintaan sudah disetujui') });
    render(<Form permintaan={existing} basePath={basePath} editing />);
    change('Keterangan baris 1', 'Catatan baru');
    await kirim('simpan');
    expect(within(await screen.findByRole('dialog')).getByRole('alert').textContent).toContain('Permintaan sudah disetujui');
    fireEvent.click(screen.getByRole('button', { name: 'Kembali edit' }));
    expect((screen.getByLabelText('Keterangan baris 1') as HTMLInputElement).value).toBe('Catatan baru');
    expect(push).not.toHaveBeenCalled();
  });

  const fillHeader = async () => {
    await pickOption('Bagian / Sub Bagian', 'Gudang');
    await pickOption('Nama pemohon', 'Fauzi');
    await pickOption('Jabatan', 'Staff');
    await pickDate('Tanggal pengajuan', '2026-11-09');
  };
  const fillRow = async () => {
    change('Nama barang baris 1', 'Paku');
    change('Jumlah baris 1', '5');
    await isiSatuan(1, 'Kg');
    await isiKategori(1);
    await chooseProject(1, 'Client');
  };

  it('sends only the filled row, without noSpk or empty optional fields', async () => {
    const api = installFakeApi({ ...routes, 'POST /api/v1/approvals': { id: 8 } });
    render(<Form basePath={basePath} />);
    await fillHeader();
    await fillRow();
    await kirim();
    await waitFor(() => expect(api.calls('POST /api/v1/approvals')).toHaveLength(1));
    const payload = (api.calls('POST /api/v1/approvals')[0].body as { payload: Record<string, unknown> }).payload;
    expect(payload).not.toHaveProperty('periode');
    expect(payload.items).toEqual([{ namaBarang: 'Paku', qty: 5, satuan: 'Kg', kategori: 'Kayu', proyek: 'Client' }]);
    expect(Object.keys((payload.items as object[])[0])).toEqual(['namaBarang', 'satuan', 'kategori', 'proyek', 'qty']);
  });

  it('Gudang: barang baru tanpa kategori ditolak sebelum dikirim', async () => {
    const api = installFakeApi({ ...routes, 'POST /api/v1/approvals': { id: 8 } });
    render(<Form basePath={basePath} />);
    await fillHeader();
    change('Nama barang baris 1', 'Paku');
    change('Jumlah baris 1', '5');
    await isiSatuan(1, 'Kg');
    await chooseProject(1, 'Client');
    periksa();
    expect(screen.getByText('Lengkapi semua kolom di setiap baris barang yang dipakai (Jumlah minimal 1).')).toBeTruthy();
    expect(api.calls('POST /api/v1/approvals')).toHaveLength(0);
  });

  it('Gudang: mengubah nama barang mengosongkan kategori yang tersisa', async () => {
    installFakeApi(routes);
    render(<Form basePath={basePath} />);
    change('Nama barang baris 1', 'Paku');
    await isiKategori(1);
    expect((screen.getByLabelText('Kategori baris 1') as HTMLSelectElement).value).toBe('Kayu');
    change('Nama barang baris 1', 'Paku besi');
    expect((screen.getByLabelText('Kategori baris 1') as HTMLSelectElement).value).toBe('');
  });

  it('PPIC: tidak ada kolom Kategori', () => {
    installFakeApi(routes);
    render(<Form basePath={permintaan_pembelian_path} />);
    expect(screen.queryByLabelText('Kategori baris 1')).toBeNull();
    expect(screen.queryByRole('combobox', { name: 'Satuan baris 1' })).toBeNull();
  });

  it.each([false, true])('form Gudang tidak menampilkan tombol Cetak (editing: %s)', async (editing) => {
    installFakeApi(routes);
    render(<Form basePath={basePath} editing={editing} permintaan={editing ? existing : undefined} />);
    expect(screen.queryByRole('button', { name: 'Cetak' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Periksa' })).not.toBeNull();
    await screen.findByRole('combobox', { name: 'Proyek baris 1' });
  });

  it('mencetak form PPIC yang sedang diisi tanpa menyimpan permintaan', async () => {
    const api = installFakeApi(routes);
    render(<Form />);
    await fillHeader();
    await fillRow();
    change('Keterangan baris 1', '<b>Segera</b>');
    fireEvent.click(screen.getByRole('button', { name: 'Cetak' }));
    await waitFor(() => expect(cetak.cetakLaporan).toHaveBeenCalledTimes(1));
    const [judul, html, opsi] = cetak.cetakLaporan.mock.calls[0] as unknown as [string, string, { label: string; identitas: unknown }];
    expect(judul).toBe('Form Permintaan Pembelian Bahan Baku');
    expect(html).toContain('Paku');
    expect(html).toContain('Client');
    expect(html).toContain('&lt;b&gt;Segera&lt;/b&gt;');
    expect(html).not.toContain('<b>Segera</b>');
    expect(opsi.label).toBe('permintaan pembelian');
    // Terbit mengikuti tanggal pengajuan (surat), bukan tanggal tetap.
    expect(opsi.identitas).toEqual({ kode: 'PPIC', nomor: '002', revisi: '00', terbit: '11/26' });
    expect(api.calls('POST /api/v1/approvals')).toHaveLength(0);
    expect(push).not.toHaveBeenCalled();
  });

  it('validates a row containing only Keterangan instead of silently discarding it', async () => {
    const api = installFakeApi(routes);
    render(<Form basePath={basePath} />);
    await fillHeader();
    await fillRow();
    fireEvent.click(screen.getByRole('button', { name: '+ Baris' }));
    change('Keterangan baris 2', 'Catatan saja');
    periksa();
    expect(screen.getByText('Lengkapi semua kolom di setiap baris barang yang dipakai (Jumlah minimal 1).')).not.toBeNull();
    expect(api.calls('POST /api/v1/approvals')).toHaveLength(0);
  });

  it('keeps the saved deadlineTanggal on edit without exposing a delivery-date column', async () => {
    const api = installFakeApi({ ...routes, 'PUT /api/v1/approvals/7': null });
    render(<Form permintaan={existing} basePath={basePath} editing />);
    expect(screen.queryByLabelText('Dikirim Tanggal baris 1')).toBeNull();
    await kirim('simpan');
    await waitFor(() => expect(api.calls('PUT /api/v1/approvals/7')).toHaveLength(1));
    const body = api.calls('PUT /api/v1/approvals/7')[0].body as { payload: { items: Record<string, unknown>[] } };
    expect(body.payload.items[0].deadlineTanggal).toBe('2026-11-20');
    expect(body.payload.items[0]).not.toHaveProperty('dikirimTanggal');
  });

  it('starts with one row and adds more with Tambah Baris', () => {
    installFakeApi(routes);
    render(<Form basePath={basePath} />);
    expect(screen.getByLabelText('Nama barang baris 1')).toBeTruthy();
    expect(screen.queryByLabelText('Nama barang baris 2')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '+ Baris' }));
    expect(screen.getByLabelText('Nama barang baris 2')).toBeTruthy();
  });

  it('menaruh tombol hapus di kolom Aksi terakhir, terpisah dari kolom No', () => {
    installFakeApi(routes);
    render(<Form basePath={basePath} />);
    expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual(['No', 'Nama barang', 'Stok', 'Jumlah', 'Satuan', 'Kategori', 'Proyek', 'No. SPK', 'Keterangan', 'Hapus']);
    const cells = Array.from(screen.getByLabelText('Nama barang baris 1').closest('tr')!.children) as HTMLElement[];
    expect(cells[0].textContent).toBe('1');
    expect(cells[0].querySelector('button')).toBeNull();
    expect(cells[cells.length - 1].querySelector('button')?.getAttribute('aria-label')).toBe('Hapus baris 1');
  });

  it('menambahkan barang menipis Gudang dengan qty saran tanpa menetapkan supplier', async () => {
    const master = { id: 31, code: 'TRP001', externalCode: null, name: 'Triplex 2 mm', stock: 2, minimumStock: 10, unit: 'lembar', category: 'Lembaran', price: 1000, locationId: null, locationCode: null, supplierId: 4, supplierName: 'PT Kayu' };
    const api = installFakeApi({ ...routes, 'GET /api/v1/items': paged([master]), 'POST /api/v1/approvals': { id: 9 } });
    render(<Form basePath={basePath} />);
    fireEvent.click(await screen.findByRole('button', { name: /Rekomendasi Restock/ }));
    expect(await screen.findByText('1 barang di bawah stok minimum')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Tambah Triplex 2 mm ke permintaan' }));

    expect((screen.getByLabelText('Nama barang baris 1') as HTMLInputElement).value).toBe('Triplex 2 mm');
    expect((screen.getByLabelText('Jumlah baris 1') as HTMLInputElement).value).toBe('8');
    expect(barisTeks(1)).toContain('2lembar');
    expect(screen.queryByLabelText('Supplier baris 1')).toBeNull();
    expect(screen.getByRole('button', { name: 'Tambah Triplex 2 mm ke permintaan' })).toHaveProperty('disabled', true);

    await fillHeader();
    await chooseProject(1, 'Client');
    await kirim();
    await waitFor(() => expect(api.calls('POST /api/v1/approvals')).toHaveLength(1));
    expect((api.calls('POST /api/v1/approvals')[0].body as { payload: { items: unknown[] } }).payload.items).toEqual([{
      itemId: 31, namaBarang: 'Triplex 2 mm', satuan: 'lembar', proyek: 'Client', supplier: undefined, qty: 8, noSpk: undefined, keterangan: undefined, tanggal: undefined, deadlineTanggal: undefined,
    }]);
  });

  it('mengisi dua baris hanya dengan papan ketik: ketik, panah, Enter, qty, Enter', async () => {
    const master = [
      { id: 31, code: 'TRP001', name: 'Triplex 2 mm', stock: 2, unit: 'lembar', category: 'Lembaran', supplierId: null, supplierName: null },
      { id: 32, code: 'PKU001', name: 'Paku 5 cm', stock: 9, unit: 'Kg', category: 'Besi', supplierId: null, supplierName: null },
    ];
    const api = installFakeApi({ ...routes, 'GET /api/v1/items': paged(master), 'POST /api/v1/approvals': { id: 9 } });
    render(<Form basePath={permintaan_pembelian_path} initialPemohon={{ bagian: 'PPIC', namaPemohon: 'Rina', jabatan: 'Staff' }} readOnlyPemohon />);
    const key = (el: HTMLElement, k: string) => fireEvent.keyDown(el, { key: k });
    const isi = async (n: number, query: string, downs: number, qty: string) => {
      const nama = screen.getByLabelText(`Nama barang baris ${n}`);
      nama.focus();
      change(`Nama barang baris ${n}`, query);
      await screen.findByRole('option', { name: /PKU001/ });
      for (let i = 0; i < downs; i++) key(nama, 'ArrowDown');
      key(nama, 'Enter');
      expect(document.activeElement).toBe(screen.getByLabelText(`Jumlah baris ${n}`));
      change(`Jumlah baris ${n}`, qty);
      key(screen.getByLabelText(`Jumlah baris ${n}`), 'Enter');
    };
    await isi(1, 'tri', 1, '4');
    expect(document.activeElement).toBe(screen.getByLabelText('Nama barang baris 2'));
    await isi(2, 'pak', 2, '7');
    expect(document.activeElement).toBe(screen.getByLabelText('Nama barang baris 3'));
    fireEvent.click(screen.getByRole('button', { name: 'Hapus baris 3' }));
    await chooseProject(1, 'Client');
    await chooseProject(2, 'Client');
    await kirim();
    await waitFor(() => expect(api.calls('POST /api/v1/approvals')).toHaveLength(1));
    const { payload } = api.calls('POST /api/v1/approvals')[0].body as { payload: { items: Record<string, unknown>[] } };
    expect(payload.items).toMatchObject([{ itemId: 31, namaBarang: 'Triplex 2 mm', satuan: 'lembar', qty: 4 }, { itemId: 32, namaBarang: 'Paku 5 cm', satuan: 'Kg', qty: 7 }]);
  });

  it.each(['mouse', 'keyboard'])('pemilihan barang melalui %s di Gudang tidak mengisi atau mengirim supplier', async (method) => {
    const master = { id: 31, code: 'TRP001', name: 'Triplex 2 mm', stock: 2, unit: 'lembar', supplierId: 4, supplierName: 'PT Kayu' };
    const api = installFakeApi({ ...routes, 'GET /api/v1/items': paged([master]), 'POST /api/v1/approvals': { id: 9 } });
    render(<Form basePath={basePath} />);
    await fillHeader();
    fireEvent.focus(screen.getByLabelText('Nama barang baris 1'));
    const option = await screen.findByRole('option', { name: /Triplex 2 mm.*TRP001/ });
    if (method === 'mouse') fireEvent.click(option);
    else {
      fireEvent.keyDown(screen.getByLabelText('Nama barang baris 1'), { key: 'ArrowDown' });
      fireEvent.keyDown(screen.getByLabelText('Nama barang baris 1'), { key: 'Enter' });
    }
    expect(screen.getByLabelText('Nama barang baris 1')).toHaveProperty('value', 'Triplex 2 mm');
    expect(barisTeks(1)).toContain('2lembar');
    expect(screen.queryByLabelText('Supplier baris 1')).toBeNull();
    change('Jumlah baris 1', '5');
    await chooseProject(1, 'Client');
    await kirim();
    await waitFor(() => expect(api.calls('POST /api/v1/approvals')).toHaveLength(1));
    const body = api.calls('POST /api/v1/approvals')[0].body as { payload: { items: Record<string, unknown>[] } };
    expect(body.payload.items[0]).toMatchObject({ itemId: 31, namaBarang: 'Triplex 2 mm', qty: 5 });
    expect(body.payload.items[0]).not.toHaveProperty('supplier');
  });

  it('edit permintaan Gudang lama tidak meneruskan supplier master yang tersimpan', async () => {
    const api = installFakeApi({ ...routes, 'PUT /api/v1/approvals/7': null });
    render(<Form permintaan={existing} basePath={basePath} editing />);
    expect(screen.queryByLabelText('Supplier baris 1')).toBeNull();
    await kirim('simpan');
    await waitFor(() => expect(api.calls('PUT /api/v1/approvals/7')).toHaveLength(1));
    const body = api.calls('PUT /api/v1/approvals/7')[0].body as { payload: { items: Record<string, unknown>[] } };
    expect(body.payload.items[0]).not.toHaveProperty('supplier');
  });

  it('keeps noSpk when the edited row has one', async () => {
    const api = installFakeApi({ ...routes, 'PUT /api/v1/approvals/7': null });
    render(<Form permintaan={existing} basePath={basePath} editing />);
    await kirim('simpan');
    await waitFor(() => expect(api.calls('PUT /api/v1/approvals/7')).toHaveLength(1));
    expect(api.calls('PUT /api/v1/approvals/7')[0].body).toMatchObject({ payload: { items: [{ noSpk: 'SPK-1' }] } });
  });

  it('mengambil stok master untuk baris lama yang punya itemId', async () => {
    const withItem = { ...existing, barang: [{ ...existing.barang[0], itemId: 31 }] };
    installFakeApi({ ...routes, 'GET /api/v1/items/31': { id: 31, name: 'Paku', stock: 12, unit: 'Kg' } });
    render(<Form permintaan={withItem} basePath={basePath} editing />);
    await waitFor(() => expect(barisTeks(1)).toContain('12'));
  });

  it('shows a server error on items.0.namaBarang next to the right row', async () => {
    installFakeApi({ ...routes, 'POST /api/v1/approvals': fail(400, 'Input Validation Error!', { 'items.0.namaBarang': ['Nama barang tidak valid'] }) });
    render(<Form basePath={basePath} />);
    await fillHeader();
    fireEvent.click(screen.getByRole('button', { name: '+ Baris' }));
    fireEvent.click(screen.getByRole('button', { name: '+ Baris' }));
    change('Nama barang baris 3', 'Paku');
    change('Jumlah baris 3', '5');
    await isiSatuan(3, 'Kg');
    await isiKategori(3);
    await chooseProject(3, 'Client');
    await kirim();
    expect(await screen.findByText('Baris 3: Nama barang tidak valid')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Kembali edit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Hapus baris 1' }));
    expect(screen.queryByText('Baris 3: Nama barang tidak valid')).toBeNull();
    expect(screen.getByText('Baris 2: Nama barang tidak valid')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Hapus baris 2' }));
    expect(screen.queryByText(/Baris \d+: Nama barang tidak valid/)).toBeNull();
  });

  it('Gudang: satuan barang baru dipilih dari master, dan error satuan tampil di barisnya', async () => {
    const api = installFakeApi({ ...routes, 'POST /api/v1/approvals': fail(400, 'Input Validation Error!', { 'items.0.satuan': ['Unknown unit'] }) });
    render(<Form basePath={basePath} />);
    await fillHeader();
    change('Nama barang baris 1', 'Paku');
    change('Jumlah baris 1', '5');
    expect(screen.getByRole('combobox', { name: 'Satuan baris 1' })).toBeTruthy();
    await isiSatuan(1, 'lembar');
    await isiKategori(1);
    await chooseProject(1, 'Client');
    await kirim();
    expect(await screen.findByText('Baris 1: Unknown unit')).toBeTruthy();
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(api.calls('POST /api/v1/approvals')[0].body).toMatchObject({ payload: { items: [{ namaBarang: 'Paku', satuan: 'lembar' }] } });
  });
});


describe('tanda tangan permintaan Gudang', () => {
  it.each(['baru', 'edit', 'revisi'])('menampilkan Kepala Gudang dan PPIC pada form %s', async (mode) => {
    installFakeApi(routes);
    render(mode === 'baru' ? <GudangForm /> : <Form permintaan={existing} basePath={basePath} editing={mode === 'edit'} />);
    await screen.findByRole('combobox', { name: 'Proyek baris 1' });
    // Form baru belum punya pemohon, jadi caption-nya Kepala Gudang; form lama menampilkan pemohonnya.
    expect(screen.getByText('Dibuat').textContent).toContain(mode === 'baru' ? 'Kepala Gudang' : 'Fauzi');
    expect(screen.getByText('Disetujui Oleh').textContent).toContain('PPIC');
    expect(screen.queryByText('Bag. Purchasing', { selector: 'p' })).toBeNull();
  });

  it('tetap menampilkan Purchasing untuk form permintaan bagian Produksi', async () => {
    installFakeApi(routes);
    render(<Form permintaan={{ ...existing, bagian: 'Produksi' }} editing />);
    await screen.findByRole('combobox', { name: 'Proyek baris 1' });
    expect(screen.getByText('Disetujui Oleh').textContent).toContain('Bag. Purchasing');
  });
});
