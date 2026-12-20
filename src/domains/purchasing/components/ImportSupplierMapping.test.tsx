import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { installFakeApi } from '@/test/fake-api';
import ImportSupplierMapping from './ImportSupplierMapping';

const row = { name: 'PT Kayu', address: 'Jl', npwp: '1', npwpPerorangan: '', nik: '' };

describe('ImportSupplierMapping', () => {
  it('reports created and skipped counts to onDone', async () => {
    installFakeApi({
      'POST /api/v1/suppliers/bulk': { created: 1, skipped: [{ row: 1, code: 'S2', name: 'A', reason: 'duplicate_in_db' }, { row: 2, code: null, name: 'Toko B', reason: 'duplicate_in_payload' }] },
    });
    const onDone = vi.fn();
    render(<ImportSupplierMapping rows={[row, row]} onClose={vi.fn()} onDone={onDone} />);
    fireEvent.click(screen.getByRole('button', { name: 'Simpan 2 Supplier' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(onDone).toHaveBeenCalledWith('1 supplier ditambahkan, 2 dilewati karena duplikat: S2, Toko B');
  });

  it('Ctrl+D menyalin dari baris tampil di atasnya, bukan dari baris yang tersaring', () => {
    const rows = [{ ...row, name: 'PT Kayu 1' }, { ...row, name: 'Toko' }, { ...row, name: 'PT Kayu 2' }];
    render(<ImportSupplierMapping rows={rows} onClose={vi.fn()} onDone={vi.fn()} />);
    const kode = () => screen.getAllByPlaceholderText('Kode') as HTMLInputElement[];
    fireEvent.change(kode()[0], { target: { value: 'AAA' } });
    fireEvent.change(kode()[1], { target: { value: 'BBB' } });
    fireEvent.change(screen.getByPlaceholderText('Cari nama atau NPWP'), { target: { value: 'kayu' } });
    expect(kode()).toHaveLength(2);
    fireEvent.keyDown(kode()[1], { key: 'd', ctrlKey: true });
    expect(kode()[1].value).toBe('AAA');
  });
});
