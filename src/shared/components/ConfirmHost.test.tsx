import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import ConfirmHost, { confirmAction } from './ConfirmHost';

describe('confirmAction', () => {
  it('resolves true on confirm and false on cancel', async () => {
    render(<ConfirmHost />);
    let result: Promise<boolean>;
    act(() => { result = confirmAction({ title: 'Hapus barang?', confirmLabel: 'Hapus', destructive: true }); });
    fireEvent.click(await screen.findByRole('button', { name: 'Hapus' }));
    await expect(result!).resolves.toBe(true);

    act(() => { result = confirmAction({ title: 'Tolak permintaan?' }); });
    fireEvent.click(await screen.findByRole('button', { name: 'Batal' }));
    await expect(result!).resolves.toBe(false);
  });
});
