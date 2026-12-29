import { describe, expect, it, vi } from 'vitest';
import { cetakFormPermintaanPembelian } from './print-permintaan-pembelian';
import { cetakLaporan } from '@/shared/lib/print-laporan';

vi.mock('@/shared/lib/print-laporan', () => ({ cetakLaporan: vi.fn(async () => {}) }));

describe('tanda tangan cetak permintaan pembelian', () => {
  it.each([
    'Gudang',
    'Gudang Bahan Baku',
    'Gudang Barang Jadi',
    ' gudang ',
    'Produksi',
    'PPIC',
  ])('mencetak penandatangan permintaan %s sebagai Kepala Gudang dan PPIC', async (bagian) => {
    await cetakFormPermintaanPembelian({ bagian, namaPemohon: 'imel', jabatan: 'Staff', tanggalPengajuan: '2026-11-23', periode: '' }, []);
    const html = vi.mocked(cetakLaporan).mock.calls.at(-1)![1];
    const document = new DOMParser().parseFromString(html, 'text/html');
    const signatures = [...document.querySelectorAll('.ppbb-frame:first-of-type .ppbb-ttd td')].map((cell) => cell.textContent);
    expect(signatures).toEqual(['DibuatKepala Gudang', 'Disetujui OlehPPIC']);
  });

  it('tetap mencetak label penandatangan tetap (Kepala Gudang dan PPIC) walau riwayat approval diberikan', async () => {
    await cetakFormPermintaanPembelian({ bagian: 'Produksi', namaPemohon: 'imel', jabatan: 'Staff', tanggalPengajuan: '2026-11-23', periode: '' }, [], { nama: 'Budi', jabatan: 'Koordinator' });
    const html = vi.mocked(cetakLaporan).mock.calls.at(-1)![1];
    const document = new DOMParser().parseFromString(html, 'text/html');
    const signatures = [...document.querySelectorAll('.ppbb-frame:first-of-type .ppbb-ttd td')].map((cell) => cell.textContent);
    expect(signatures).toEqual(['DibuatKepala Gudang', 'Disetujui OlehPPIC']);
  });

  it('menggunakan layout portrait dinamis tanpa tinggi tetap dan jumlah baris mengikuti item', async () => {
    await cetakFormPermintaanPembelian(
      { bagian: 'PPIC Gudang Bahan', namaPemohon: 'Fauzi', jabatan: 'Staff', tanggalPengajuan: '2026-12-14', periode: 'Desember 2026' },
      [{ namaBarang: 'Sekrup 1 1/4"', qty: '4000', satuan: 'Pcs', proyek: 'Bogor 7801' }],
    );
    const [, html, options] = vi.mocked(cetakLaporan).mock.calls.at(-1)!;
    expect(options?.landscape).toBe(false);
    expect(options?.tampilkanKop).toBe(false);
    expect(html).not.toContain('height: 138mm');
    expect(html).not.toContain('overflow: hidden');
    const document = new DOMParser().parseFromString(html, 'text/html');
    const frames = document.querySelectorAll('.ppbb-frame');
    expect(frames).toHaveLength(1);
    expect(frames[0].querySelector('.ppbb-identitas')?.textContent).toContain('PPIC002');
    expect(frames[0].querySelector('.ppbb-identitas')?.textContent).toContain('Terbit : 12/26');
    expect(frames[0].querySelector('.ppbb-info')?.textContent).toContain('14 Desember 2026');
    expect(frames[0].querySelector('.ppbb-periode')?.textContent).toContain('Desember 2026');
    const rows = frames[0].querySelectorAll('.ppbb-items tbody tr');
    expect(rows).toHaveLength(1);
    expect(rows[0].textContent).toContain('Sekrup 1 1/4"');
    expect(rows[0].textContent).toContain('4.000');
  });

  it('menampilkan seluruh item dalam satu form utuh saat item lebih dari 11 tanpa memotong tanda tangan', async () => {
    const items = Array.from({ length: 13 }, (_, i) => ({ namaBarang: `Barang ${i + 1}`, qty: '1', satuan: 'Pcs', proyek: 'Proyek A' }));
    await cetakFormPermintaanPembelian(
      { bagian: 'Gudang', namaPemohon: 'Fauzi', jabatan: 'Staff', tanggalPengajuan: '2026-12-14', periode: '' },
      items,
    );
    const [, html] = vi.mocked(cetakLaporan).mock.calls.at(-1)!;
    const document = new DOMParser().parseFromString(html, 'text/html');
    expect(document.querySelectorAll('.ppbb-frame')).toHaveLength(1);
    const rows = document.querySelectorAll('.ppbb-items tbody tr');
    expect(rows).toHaveLength(13);
    expect(rows[0].textContent).toContain('Barang 1');
    expect(rows[12].textContent).toContain('Barang 13');
    expect(document.querySelector('.ppbb-ttd')?.textContent).toContain('Kepala Gudang');
    expect(document.querySelector('.ppbb-ttd')?.textContent).toContain('PPIC');
  });
});
