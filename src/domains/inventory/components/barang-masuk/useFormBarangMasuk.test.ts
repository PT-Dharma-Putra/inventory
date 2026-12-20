import { describe, expect, it } from 'vitest';
import { peringatanHasilQc, peringatanJumlahMasuk, qtyLolos, sisaPoSetelah } from './useFormBarangMasuk';

describe('sisaPoSetelah', () => {
  const row = (over: object) => ({ purchaseOrderLineId: 11, sisa: 10, qtyArrived: '10', qtyGagal: '', ...over });

  it('mengembalikan null jika baris PO belum dipilih', () => {
    expect(sisaPoSetelah(row({ purchaseOrderLineId: 0 }))).toBeNull();
  });

  it('mengurangi sisa dengan barang lolos, bukan kedatangan', () => {
    expect(sisaPoSetelah(row({ sisa: 20 }))).toBe(10);
    expect(sisaPoSetelah(row({}))).toBe(0);
    expect(sisaPoSetelah(row({ qtyArrived: '2.375' }))).toBe(7.625);
    expect(sisaPoSetelah(row({ qtyArrived: '' }))).toBe(10);
    // PO 100, datang 100, 5 gagal: supplier masih berutang 5.
    expect(sisaPoSetelah(row({ sisa: 100, qtyArrived: '100', qtyGagal: '5' }))).toBe(5);
  });
});

describe('qtyLolos', () => {
  it('kedatangan dikurangi tidak lolos dalam seperseribu', () => {
    expect(qtyLolos({ qtyArrived: '10', qtyGagal: '' })).toBe(10);
    expect(qtyLolos({ qtyArrived: '0.3', qtyGagal: '0.1' })).toBe(0.2);
    expect(qtyLolos({ qtyArrived: '5', qtyGagal: '6' })).toBe(0);
  });
});

describe('peringatanHasilQc', () => {
  it('alasan wajib hanya saat ada yang tidak lolos, dan tidak boleh melebihi kedatangan', () => {
    expect(peringatanHasilQc({ qtyArrived: '10', qtyGagal: '', alasan: '' })).toBe('');
    expect(peringatanHasilQc({ qtyArrived: '10', qtyGagal: '1', alasan: '' })).toMatch(/alasan/);
    expect(peringatanHasilQc({ qtyArrived: '10', qtyGagal: '11', alasan: 'x' })).toMatch(/melebihi/);
  });
});

describe('validasi jumlah Barang Masuk', () => {
  it.each(['kedatangan', 'rekap'] as const)('shows a short warning for incomplete %s decimals', (field) => {
    expect(peringatanJumlahMasuk('1.', field)).toBe('Lengkapi angka desimal.');
    expect(peringatanJumlahMasuk('0.', field)).toBe('Lengkapi angka desimal.');
  });

  it.each(['0.001', '.5', '1.125', '100000'])('accepts arrival %s', (value) => {
    expect(peringatanJumlahMasuk(value, 'kedatangan')).toBe('');
  });

  it.each(['', '0', '-1', '100000.001', '1.0001', '1.', 'NaN', '1e2'])('rejects arrival %s', (value) => {
    expect(peringatanJumlahMasuk(value, 'kedatangan')).not.toBe('');
  });

  it.each(['0', '0.001', '2.375', '999999999'])('accepts purchase %s', (value) => {
    expect(peringatanJumlahMasuk(value, 'rekap')).toBe('');
  });

  it.each(['', '-1', '1000000000', '999999999.001', '1.0001', '1.', 'Infinity'])('rejects purchase %s', (value) => {
    expect(peringatanJumlahMasuk(value, 'rekap')).not.toBe('');
  });
});
