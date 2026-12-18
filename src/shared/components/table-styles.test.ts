import { describe, expect, it, vi } from 'vitest';
import { rowOpen } from './table-styles';

const row = document.createElement('tr');
const button = document.createElement('button');
row.append(button);

describe('rowOpen', () => {
  it('opens on row click and on Enter, ignores clicks on controls', () => {
    const open = vi.fn();
    const props = rowOpen(open);
    props.onClick({ currentTarget: row, target: row });
    props.onKeyDown({ key: 'Enter', target: row, currentTarget: row, preventDefault: () => {} });
    expect(open).toHaveBeenCalledTimes(2);
    props.onClick({ currentTarget: row, target: button });
    props.onKeyDown({ key: 'Enter', target: button, currentTarget: row, preventDefault: () => {} });
    expect(open).toHaveBeenCalledTimes(2);
  });
});
