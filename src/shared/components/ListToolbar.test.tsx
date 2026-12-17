import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import ListToolbar from './ListToolbar';

describe('ListToolbar', () => {
  it('menampilkan cari, filter, dan aksi', () => {
    const onSearch = vi.fn();
    render(<ListToolbar searchValue="" onSearchChange={onSearch} placeholder="Cari data" actions={<button>Tambah</button>}><span>Filter A</span></ListToolbar>);
    fireEvent.change(screen.getByPlaceholderText('Cari data'), { target: { value: 'x' } });
    expect(onSearch).toHaveBeenCalledWith('x');
    expect(screen.getByText('Filter A')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Tambah' })).not.toBeNull();
  });

  it('mengganti toolbar dengan bar pilihan saat ada baris terpilih', () => {
    const onClear = vi.fn();
    const props = { onSearchChange: vi.fn(), placeholder: 'Cari data', selection: { count: 0, onClear, actions: <button>Atur lokasi</button> } };
    const { rerender } = render(<ListToolbar {...props} />);
    expect(screen.queryByText(/dipilih/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Atur lokasi' })).toBeNull();
    rerender(<ListToolbar {...props} selection={{ ...props.selection, count: 2 }} />);
    expect(screen.getByText('2 dipilih')).not.toBeNull();
    expect(screen.queryByPlaceholderText('Cari data')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Atur lokasi' }));
    fireEvent.click(screen.getByRole('button', { name: 'Hapus pilihan' }));
    expect(onClear).toHaveBeenCalled();
  });
});
