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
});
