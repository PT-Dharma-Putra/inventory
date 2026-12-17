import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import TextSizeControl from './TextSizeControl';

describe('TextSizeControl', () => {
  afterEach(() => {
    localStorage.clear();
    document.documentElement.style.fontSize = '';
  });

  it('sets the root font size, marks the choice and saves it', () => {
    render(<TextSizeControl userId={7} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Teks besar' }));

    expect(document.documentElement.style.fontSize).toBe('114.2857%');
    expect(screen.getByRole('radio', { name: 'Teks besar' }).getAttribute('aria-checked')).toBe('true');
    expect(localStorage.getItem('textSize:7')).toBe('besar');
  });

  it('ArrowRight from "Teks normal" selects "Teks besar"', () => {
    render(<TextSizeControl userId={7} />);
    const normal = screen.getByRole('radio', { name: 'Teks normal' });
    normal.focus();
    fireEvent.keyDown(normal, { key: 'ArrowRight' });

    expect(screen.getByRole('radio', { name: 'Teks besar' }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('radio', { name: 'Teks besar' }).tabIndex).toBe(0);
    expect(normal.tabIndex).toBe(-1);
  });
});
