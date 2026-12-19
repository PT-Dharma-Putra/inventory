import { expect } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';

/** Open a SelectField trigger (by aria-label) and pick one of its options. */
export async function pickOption(label: string | RegExp, option: string | RegExp) {
  const trigger = screen.getByRole('combobox', { name: label });
  fireEvent.pointerDown(trigger);
  fireEvent.mouseDown(trigger);
  fireEvent.click(trigger);
  const item = await screen.findByRole('option', { name: option });
  // Base UI ignores the item click while the trigger's own click is still settling in the same tick; a real user always has a gap here. Without it the popup reopens after selecting.
  await new Promise((resolve) => setTimeout(resolve, 0));
  fireEvent.pointerMove(item);
  fireEvent.mouseMove(item);
  fireEvent.pointerDown(item);
  fireEvent.mouseDown(item);
  fireEvent.pointerUp(item);
  fireEvent.mouseUp(item);
  fireEvent.click(item);
}

const monthIndex = (iso: string) => Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7)) - 1;

/** Open a DatePicker (by label or trigger element) and click the given 'yyyy-MM-dd' day, paging months as needed. */
export async function pickDate(label: string | RegExp | HTMLElement, iso: string) {
  fireEvent.click(label instanceof HTMLElement ? label : screen.getByLabelText(label));
  const popup = () => document.querySelector('[data-slot="popover-content"]');
  await waitFor(() => expect(popup()).not.toBeNull());
  let shown = popup()!;
  for (let i = 0; i < 48 && !shown.querySelector(`td[data-day="${iso}"]:not([data-outside])`); i++) {
    const cur = shown.querySelector('td[data-day]:not([data-outside])')!.getAttribute('data-day')!;
    const back = monthIndex(iso) < monthIndex(cur);
    fireEvent.click(within(shown as HTMLElement).getByRole('button', { name: back ? /sebelum|previous/i : /berikut|selanjutnya|next/i }));
    shown = popup()!;
  }
  fireEvent.click(shown.querySelector(`td[data-day="${iso}"] button`)!);
  await waitFor(() => expect(popup()).toBeNull());
}
