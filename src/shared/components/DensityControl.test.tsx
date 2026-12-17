import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import DensityControl from './DensityControl';

describe('DensityControl', () => {
  afterEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.density;
  });

  it('clicking "Lega" sets data-density and saves it', () => {
    render(<DensityControl userId={7} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Lega' }));

    expect(document.documentElement.dataset.density).toBe('lega');
    expect(localStorage.getItem('density:7')).toBe('lega');
  });
});
