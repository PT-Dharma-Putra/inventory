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

  it('expands a row to show its lines; rows that cannot expand still use onRowClick', () => {
    const onRowClick = vi.fn();
    const two: Row[] = [{ id: 1, name: 'Baut M10', stock: 12 }, { id: 2, name: 'Mur M10', stock: 3 }];
    render(<DataTable columns={columns} rows={two} rowKey={(r) => r.id} onRowClick={onRowClick} expand={{ canExpand: (r) => r.id === 1, render: (r) => <p>Isi {r.name}</p> }} />);
    fireEvent.click(screen.getByText('Baut M10').closest('tr')!);
    expect(screen.getByText('Isi Baut M10')).toBeTruthy();
    expect(onRowClick).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Mur M10').closest('tr')!);
    expect(onRowClick).toHaveBeenCalledWith(two[1]);
  });

  it('cards: labels each cell, hides flagged columns, keeps one DOM per row and table roles', () => {
    const cols: Column<Row>[] = [...columns, { key: 'id', label: 'ID', hideInCards: true }];
    render(<DataTable cards columns={cols} rows={rows} rowKey={(r) => r.id} onSort={() => {}} />);
    expect(screen.getAllByText('Baut M10')).toHaveLength(1);
    const cell = screen.getByText('12').closest('td')!;
    expect(cell.getAttribute('data-label')).toBe('Stok');
    expect(cell.getAttribute('role')).toBe('cell');
    expect(screen.getByText('1', { selector: 'td' }).className).toContain('max-sm:hidden!');
    expect(screen.getByRole('table')).toBeTruthy();
  });
});
