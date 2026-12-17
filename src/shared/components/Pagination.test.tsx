import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import Pagination from './Pagination';

describe('Pagination', () => {
  it('marks the current page with the division primary color', () => {
    render(<Pagination page={1} pageSize={20} total={46} onPageChange={vi.fn()} />);
    const active = screen.getByRole('button', { name: '1' });
    expect(active.getAttribute('aria-current')).toBe('page');
    expect(active.classList.contains('bg-primary')).toBe(true);
  });
});
