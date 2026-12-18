import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import Pagination from './Pagination';

describe('Pagination', () => {
  it('marks the current page with the division primary color', () => {
    render(<Pagination page={1} pageSize={20} total={46} onPageChange={vi.fn()} />);
    const active = screen.getByRole('button', { name: '1' });
    expect(active.getAttribute('aria-current')).toBe('page');
    expect(active.classList.contains('bg-primary')).toBe(true);
  });

  it('shows the range, and a page size choice resets to page 1', () => {
    localStorage.clear();
    const onPageChange = vi.fn();
    render(<Pagination page={2} pageSize={20} total={56} onPageChange={onPageChange} />);
    expect(screen.getByText(/Menampilkan/).textContent).toBe('Menampilkan 21–40 dari 56');
    fireEvent.change(screen.getByRole('combobox', { name: 'Baris per halaman' }), { target: { value: '50' } });
    expect(onPageChange).toHaveBeenCalledWith(1);
    expect(localStorage.getItem('pageSize:')).toBe('50');
    localStorage.clear();
  });
});
