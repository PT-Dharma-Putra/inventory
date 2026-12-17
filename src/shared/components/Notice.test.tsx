import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import Notice, { NoticeInfoButton } from './Notice';

afterEach(() => localStorage.clear());

describe('Notice', () => {
  it('renders title and body', () => {
    render(<Notice tone="info" title="Judul">Isi pesan</Notice>);
    expect(screen.getByRole('status').textContent).toContain('Judul');
    expect(screen.getByText('Isi pesan')).toBeTruthy();
  });

  it('dismiss hides, persists, and the info button re-shows it', () => {
    render(<><NoticeInfoButton dismissKey="t" title="Judul" /><Notice tone="warning" title="Judul" dismissKey="t">Isi</Notice></>);
    fireEvent.click(screen.getByRole('button', { name: 'Tutup pemberitahuan' }));
    expect(screen.queryByText('Isi')).toBeNull();
    expect(localStorage.getItem('notice:t')).toBe('1');
    fireEvent.click(screen.getByRole('button', { name: /Tampilkan pemberitahuan/ }));
    expect(screen.getByText('Isi')).toBeTruthy();
    expect(localStorage.getItem('notice:t')).toBeNull();
  });

  it('error is an alert and not dismissible', () => {
    render(<Notice tone="error" title="Gagal" dismissKey="e" />);
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
