import { describe, expect, it, vi } from 'vitest';
import { cetakFormPermintaanPembelian } from './print-permintaan-pembelian';
import { cetakLaporan } from '@/shared/lib/print-laporan';

vi.mock('@/shared/lib/print-laporan', () => ({ cetakLaporan: vi.fn(async () => {}) }));

describe('tanda tangan cetak permintaan pembelian', () => {
  it.each([
    ['Gudang', 'PPIC'],
    ['Gudang Bahan Baku', 'PPIC'],
    ['Gudang Barang Jadi', 'PPIC'],
    [' gudang ', 'PPIC'],
    ['Produksi', 'Bag. Purchasing'],
    ['PPIC', 'Bag. Purchasing'],
  ])('mencetak penandatangan permintaan %s sebagai Kepala Gudang dan %s', async (bagian, penyetuju) => {
    await cetakFormPermintaanPembelian({ bagian, namaPemohon: 'imel', jabatan: 'Staff', tanggalPengajuan: '2026-11-23', periode: '' }, []);
    const html = vi.mocked(cetakLaporan).mock.calls.at(-1)![1];
    const document = new DOMParser().parseFromString(html, 'text/html');
    const signatures = [...document.querySelectorAll('.ppbb-frame:first-of-type .ppbb-ttd td')].map((cell) => cell.textContent);
    expect(signatures).toEqual(['DibuatimelStaff', `Disetujui Oleh${penyetuju}`]);
  });

  it('mencetak nama dan jabatan penyetuju dari riwayat approval', async () => {
    await cetakFormPermintaanPembelian({ bagian: 'Produksi', namaPemohon: 'imel', jabatan: 'Staff', tanggalPengajuan: '2026-11-23', periode: '' }, [], { nama: 'Budi', jabatan: 'Koordinator' });
    const html = vi.mocked(cetakLaporan).mock.calls.at(-1)![1];
    const document = new DOMParser().parseFromString(html, 'text/html');
    const signatures = [...document.querySelectorAll('.ppbb-frame:first-of-type .ppbb-ttd td')].map((cell) => cell.textContent);
    expect(signatures).toEqual(['DibuatimelStaff', 'Disetujui OlehBudiKoordinator']);
  });

  it('menggunakan layout portrait 1 form per halaman berbingkai dengan info pengaju, periode, tanggal Indonesia, dan 11 baris per form', async () => {
    await cetakFormPermintaanPembelian(
      { bagian: 'PPIC Gudang Bahan', namaPemohon: 'Fauzi', jabatan: 'Staff', tanggalPengajuan: '2026-12-14', periode: 'Desember 2026' },
      [{ namaBarang: 'Sekrup 1 1/4"', qty: '4000', satuan: 'Pcs', proyek: 'Bogor 7801' }],
    );
    const [, html, options] = vi.mocked(cetakLaporan).mock.calls.at(-1)!;
    expect(options?.landscape).toBe(false);
    expect(options?.tampilkanKop).toBe(false);
    const document = new DOMParser().parseFromString(html, 'text/html');
    const pages = document.querySelectorAll('.ppbb-page');
    expect(pages).toHaveLength(1);
    const frames = pages[0].querySelectorAll('.ppbb-frame');
    expect(frames).toHaveLength(1);
    expect(frames[0].querySelector('.ppbb-identitas')?.textContent).toContain('PPIC002');
    expect(frames[0].querySelector('.ppbb-identitas')?.textContent).toContain('Terbit : 12/26');
    expect(frames[0].querySelector('.ppbb-info')?.textContent).toContain('14 Desember 2026');
    expect(frames[0].querySelector('.ppbb-periode')?.textContent).toContain('Desember 2026');
    const rows = frames[0].querySelectorAll('.ppbb-items tbody tr');
    expect(rows).toHaveLength(11);
    expect(rows[0].textContent).toContain('Sekrup 1 1/4"');
    expect(rows[0].textContent).toContain('4.000');
  });

  it('membagi lebih dari 11 barang ke halaman portrait berikutnya (1 form per halaman)', async () => {
    const items = Array.from({ length: 13 }, (_, i) => ({ namaBarang: `Barang ${i + 1}`, qty: '1', satuan: 'Pcs', proyek: 'Proyek A' }));
    await cetakFormPermintaanPembelian(
      { bagian: 'Gudang', namaPemohon: 'Fauzi', jabatan: 'Staff', tanggalPengajuan: '2026-12-14', periode: '' },
      items,
    );
    const [, html] = vi.mocked(cetakLaporan).mock.calls.at(-1)!;
    const document = new DOMParser().parseFromString(html, 'text/html');
    const pages = document.querySelectorAll('.ppbb-page');
    expect(pages).toHaveLength(2);
    expect(pages[0].querySelectorAll('.ppbb-frame')).toHaveLength(1);
    expect(pages[1].querySelectorAll('.ppbb-frame')).toHaveLength(1);
    expect(pages[0].textContent).toContain('Barang 11');
    expect(pages[0].textContent).not.toContain('Barang 12');
    expect(pages[1].textContent).toContain('Barang 12');
    expect(pages[1].textContent).toContain('Barang 13');
  });
});
