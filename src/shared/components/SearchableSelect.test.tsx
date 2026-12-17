import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import SearchableSelect from './SearchableSelect';

const options = [
  { value: '1', label: 'Triplex 18mm' },
  { value: '2', label: 'Paku Beton' },
  { value: '3', label: 'Lem Kayu' },
];

function setup(value = '') {
  const onChange = vi.fn();
  render(<SearchableSelect value={value} onChange={onChange} options={options} placeholder="Pilih barang" aria-label="Nama barang" />);
  return onChange;
}

// Opens the list the way a user does: focus the combobox (click or Tab).
function buka(name: string) {
  const input = screen.getByRole('combobox', { name });
  fireEvent.focus(input);
  return input;
}

describe('SearchableSelect', () => {
  it('shows the placeholder, or the label of the chosen value', () => {
    setup();
    expect((screen.getByRole('combobox', { name: 'Nama barang' }) as HTMLInputElement).value).toBe('');
    expect(screen.getByRole('combobox', { name: 'Nama barang' }).getAttribute('placeholder')).toBe('Pilih barang');
  });

  it('shows the selected label', () => {
    setup('2');
    expect((screen.getByRole('combobox', { name: 'Nama barang' }) as HTMLInputElement).value).toBe('Paku Beton');
  });

  it('filters the list by the search text and picks an option on click', () => {
    const onChange = setup();
    const input = buka('Nama barang');
    expect(screen.getAllByRole('option')).toHaveLength(3);
    fireEvent.change(input, { target: { value: 'pAk' } });
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Paku Beton']);
    fireEvent.click(screen.getByRole('option', { name: 'Paku Beton' }));
    expect(onChange).toHaveBeenCalledWith('2');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('shows the empty text when nothing matches', () => {
    setup();
    const input = buka('Nama barang');
    fireEvent.change(input, { target: { value: 'zzz' } });
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    expect(screen.getByText('Tidak ada data')).not.toBeNull();
  });

  it('supports arrow keys + Enter, and Escape closes without choosing', () => {
    const onChange = setup();
    const input = buka('Nama barang');
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith('2');

    buka('Nama barang');
    fireEvent.keyDown(screen.getByRole('combobox', { name: 'Nama barang' }), { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('highlights the first match while typing, and Tab picks it when it is the only match', () => {
    const onChange = setup();
    const input = buka('Nama barang');
    fireEvent.change(input, { target: { value: 'lem' } });
    expect(input.getAttribute('aria-activedescendant')).toBe(screen.getByRole('option', { name: 'Lem Kayu' }).id);
    fireEvent.keyDown(input, { key: 'Tab' });
    expect(onChange).toHaveBeenCalledWith('3');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('restores the selected label on blur without choosing', () => {
    const onChange = setup('1');
    const input = buka('Nama barang');
    fireEvent.change(input, { target: { value: 'pak' } });
    fireEvent.blur(input);
    expect(screen.queryByRole('listbox')).toBeNull();
    expect((input as HTMLInputElement).value).toBe('Triplex 18mm');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('ignores Enter and hides stale options while a search is pending', () => {
    const onChange = vi.fn();
    render(<SearchableSelect value="" onChange={onChange} onSearch={vi.fn()} pending options={options} placeholder="Pilih" aria-label="Nama barang" />);
    const input = buka('Nama barang');
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('SearchableSelect berkelompok', () => {
  const groupedOptions = [
    { value: '1', label: 'PT Kayu', group: 'Supplier Lainnya' },
    { value: '2', label: 'PT Besi', group: 'Supplier Material' },
  ];
  const groups = [{ label: 'Supplier Material', emptyText: 'Belum dipetakan' }, { label: 'Supplier Lainnya' }];

  it('mengurutkan pilihan menurut kelompok dan melewati judul kelompok saat navigasi keyboard', () => {
    const onChange = vi.fn();
    render(<SearchableSelect value="" onChange={onChange} options={groupedOptions} groups={groups} placeholder="Pilih" aria-label="Supplier" />);
    const input = buka('Supplier');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['PT Besi', 'PT Kayu']);
    expect(within(screen.getByRole('group', { name: 'Supplier Material' })).getByRole('option').textContent).toBe('PT Besi');
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith('1');
  });

  it('mencari di kedua kelompok dan tetap memilih hasil yang tepat dengan Enter', () => {
    const onChange = vi.fn();
    render(<SearchableSelect value="1" onChange={onChange} options={groupedOptions} groups={groups} placeholder="Pilih" aria-label="Supplier" />);
    const input = buka('Supplier');
    fireEvent.change(input, { target: { value: 'BESI' } });
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['PT Besi']);
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith('2');
  });

  it('menampilkan kelompok kosong dan garis pemisah tanpa menjadikannya pilihan', () => {
    render(<SearchableSelect value="" onChange={vi.fn()} options={groupedOptions.slice(0, 1)} groups={groups} placeholder="Pilih" aria-label="Supplier" />);
    buka('Supplier');
    expect(screen.getByText('Belum dipetakan')).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Supplier Lainnya' }).parentElement?.className).toContain('border-t');
    expect(screen.getAllByRole('option')).toHaveLength(1);
  });
});

describe('SearchableSelect autoFocus and flip', () => {
  it('focuses the input on mount; typing filters the list', () => {
    render(<SearchableSelect value="" onChange={vi.fn()} options={options} placeholder="Pilih barang" aria-label="Nama barang" autoFocus />);
    const input = screen.getByRole('combobox', { name: 'Nama barang' });
    expect(document.activeElement).toBe(input);
    fireEvent.change(input, { target: { value: 'b' } });
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Paku Beton']);
  });

  it('opens upwards when there is no room below', () => {
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(600);
    render(<SearchableSelect value="" onChange={vi.fn()} options={options} placeholder="Pilih barang" aria-label="Nama barang" />);
    const input = screen.getByRole('combobox', { name: 'Nama barang' });
    const wrap = input.parentElement as HTMLElement;
    wrap.getBoundingClientRect = () => ({ top: 500, bottom: 530, left: 10, right: 110, width: 100, height: 30, x: 10, y: 500, toJSON() {} });
    fireEvent.focus(input);
    const panel = screen.getByRole('listbox').parentElement as HTMLElement;
    expect(panel.style.bottom).toBe('102px');
    expect(panel.style.top).toBe('');
    vi.restoreAllMocks();
  });
});

describe('SearchableSelect description', () => {
  it('menampilkan baris kedua di bawah label dan ikut dicari', () => {
    render(<SearchableSelect value="" onChange={vi.fn()} options={[{ value: '1', label: 'Lemari', description: 'Ruang tamu' }, { value: '2', label: 'Meja' }]} placeholder="Pilih" aria-label="Item" />);
    const input = buka('Item');
    expect(screen.getByText('Ruang tamu').className).toContain('text-xs');
    fireEvent.change(input, { target: { value: 'tamu' } });
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['LemariRuang tamu']);
  });
});

describe('SearchableSelect typing hint', () => {
  it('shows a hint from the aria-label while focused with empty text, and the placeholder otherwise', () => {
    render(<SearchableSelect value="" onChange={vi.fn()} options={options} placeholder="Pilih SPK" aria-label="Satuan baris 3" />);
    const input = buka('Satuan baris 3');
    expect(input.getAttribute('placeholder')).toBe('Ketik satuan untuk mencari…');
    fireEvent.blur(input);
    expect(input.getAttribute('placeholder')).toBe('Pilih SPK');
  });
});

describe('SearchableSelect token search', () => {
  it('matches every word in any order, bolds each word, and calls onPicked after Enter', () => {
    const onChange = vi.fn();
    const onPicked = vi.fn();
    render(<SearchableSelect value="" onChange={onChange} onPicked={onPicked} options={[{ value: '1', label: 'MEJA DOKTER (KD)', description: 'Klinik Paru/Spirometer' }, { value: '2', label: 'Meja Makan' }]} placeholder="Pilih" aria-label="Item" />);
    const input = buka('Item');
    fireEvent.change(input, { target: { value: 'paru meja' } });
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['MEJA DOKTER (KD)Klinik Paru/Spirometer']);
    expect(screen.getAllByText(/^(Paru|Meja)$/i).every((m) => m.tagName === 'MARK')).toBe(true);
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith('1');
    expect(onPicked).toHaveBeenCalledTimes(1);
  });

  it('does not submit the surrounding form on Enter; on a closed list Enter only opens it', () => {
    render(<SearchableSelect value="" onChange={vi.fn()} options={options} placeholder="Pilih barang" aria-label="Nama barang" />);
    const input = screen.getByRole('combobox', { name: 'Nama barang' });
    // fireEvent returns false when the keydown was default-prevented (the form would not submit).
    expect(fireEvent.keyDown(input, { key: 'Enter' })).toBe(false);
    expect(screen.getByRole('listbox')).not.toBeNull();
  });

  it('does not filter locally when onSearch is given (the server filters)', () => {
    const onSearch = vi.fn();
    render(<SearchableSelect value="" onChange={vi.fn()} options={options} placeholder="Pilih barang" aria-label="Nama barang" onSearch={onSearch} />);
    fireEvent.focus(screen.getByRole('combobox', { name: 'Nama barang' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Nama barang' }), { target: { value: 'pAk' } });
    expect(onSearch).toHaveBeenCalledWith('pAk');
    expect(screen.getAllByRole('option')).toHaveLength(3);
  });
});
