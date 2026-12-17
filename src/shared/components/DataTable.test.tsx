import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import DataTable, { type Column } from './DataTable';

type Row = { id: number; name: string; stock: number };
const columns: Column<Row>[] = [
  { key: 'name', label: 'Nama', sortKey: 'name' },
  { key: 'stock', label: 'Stok', align: 'right' },
];
const rows: Row[] = [{ id: 1, name: 'Baut M10', stock: 12 }];

describe('DataTable', () => {
  it('sorts by header, opens a row by click and Enter, and shows the empty message', () => {
    const onSort = vi.fn();
    const onRowClick = vi.fn();
    const { rerender } = render(<DataTable columns={columns} rows={rows} rowKey={(r) => r.id} onSort={onSort} onRowClick={onRowClick} />);
    fireEvent.click(screen.getByRole('button', { name: 'Nama' }));
    expect(onSort).toHaveBeenCalledWith('name');
    const row = screen.getByText('Baut M10').closest('tr')!;
    fireEvent.click(row);
    fireEvent.keyDown(row, { key: 'Enter' });
    expect(onRowClick).toHaveBeenCalledTimes(2);

    rerender(<DataTable columns={columns} rows={[]} rowKey={(r) => r.id} empty="Belum ada barang" />);
    expect(screen.getByText('Belum ada barang')).toBeTruthy();
  });
});
