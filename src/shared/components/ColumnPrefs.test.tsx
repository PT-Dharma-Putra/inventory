import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import ScrollableTable from './ScrollableTable';
import ColumnChooser from './ColumnChooser';
import { setTablePrefsUser } from '@/shared/lib/table-prefs';

const App = () => (
  <>
    <ColumnChooser tableId="t" />
    <ScrollableTable tableId="t">
      <table><thead><tr><th>Nama</th><th>Stok</th></tr></thead><tbody><tr><td>A</td><td>5</td></tr></tbody></table>
    </ScrollableTable>
  </>
);

describe('pilih kolom', () => {
  beforeEach(() => { localStorage.clear(); setTablePrefsUser(7); });

  it('menyembunyikan kolom, menyimpannya per pengguna, dan kolom pertama terkunci', async () => {
    const err = vi.spyOn(console, 'error');
    render(<App />);
    expect(document.querySelectorAll('[data-col-resize]')).toHaveLength(2);
    fireEvent.click(await screen.findByRole('button', { name: /Kolom/ }));
    expect(screen.queryByLabelText('Nama')).toBeNull();
    fireEvent.click(screen.getByLabelText('Stok'));
    expect(JSON.parse(localStorage.getItem('cols:7:t')!)).toEqual(['Stok']);
    expect(document.querySelector('style')!.textContent).toContain(':nth-child(2)');
    fireEvent.click(screen.getByText('Tampilkan semua'));
    expect(localStorage.getItem('cols:7:t')).toBeNull();
    expect(err).not.toHaveBeenCalled();
  });
});
