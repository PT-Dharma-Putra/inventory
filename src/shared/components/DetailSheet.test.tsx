import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import DetailSheet from './DetailSheet';

function setup(props: Partial<React.ComponentProps<typeof DetailSheet>> = {}) {
  const onOpenChange = vi.fn();
  render(
    <DetailSheet open onOpenChange={onOpenChange} title="Rincian" position={{ index: 0, total: 3 }} onPrev={vi.fn()} onNext={props.onNext ?? vi.fn()} {...props}>
      {props.children ?? <p>isi</p>}
    </DetailSheet>,
  );
  return onOpenChange;
}

describe('DetailSheet', () => {
  it('closes when the overlay is clicked', () => {
    const onOpenChange = setup();
    fireEvent.click(document.querySelector('[data-slot="sheet-overlay"]')!);
    expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything());
  });

  it('goes to the next record on ArrowDown, but not while typing', () => {
    const onNext = vi.fn();
    setup({ onNext, children: <input aria-label="cari" /> });
    fireEvent.keyDown(screen.getByLabelText('cari'), { key: 'ArrowDown' });
    expect(onNext).not.toHaveBeenCalled();
    fireEvent.keyDown(document.body, { key: 'ArrowDown' });
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('disables the previous button on the first record and shows the position', () => {
    setup();
    expect((screen.getByRole('button', { name: 'Sebelumnya' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Berikutnya' }) as HTMLButtonElement).disabled).toBe(false);
    expect(screen.getByText('1/3')).toBeTruthy();
  });
});
