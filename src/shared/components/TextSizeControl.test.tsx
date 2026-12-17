import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import TextSizeControl from './TextSizeControl';

describe('TextSizeControl', () => {
  afterEach(() => {
    localStorage.clear();
    document.documentElement.style.fontSize = '';
  });

  it('sets the root font size, marks the choice and saves it', () => {
    render(<TextSizeControl />);
    fireEvent.click(screen.getByRole('button', { name: 'Teks besar' }));

    expect(document.documentElement.style.fontSize).toBe('114.2857%');
    expect(screen.getByRole('button', { name: 'Teks besar' }).getAttribute('aria-pressed')).toBe('true');
    expect(localStorage.getItem('textSize')).toBe('besar');
  });
});
