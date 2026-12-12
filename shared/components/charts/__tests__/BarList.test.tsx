import { render, screen, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { BarList, type BarListItem } from '../BarList';

const ITEMS: BarListItem[] = [
  { key: 'a', label: 'Discovery', value: 4, color: 'var(--viz-emphasis)', href: '/pipeline?stage=discovery' },
  { key: 'b', label: 'Scoping', value: 2, color: 'var(--viz-context)', href: '/pipeline?stage=scoping' },
  { key: 'c', label: 'Launch', value: 0, color: 'var(--viz-context)', href: '/pipeline?stage=launch' },
];

function bars() {
  return within(screen.getByRole('list', { name: '6 Active' }))
    .getAllByRole('listitem')
    .map((item) => {
      const bar = item.querySelector<HTMLElement>('[aria-hidden="true"]');
      return { label: item.querySelector('span')?.textContent, width: bar?.style.width, value: bar?.nextElementSibling?.textContent };
    });
}

describe('BarList', () => {
  it('draws one labeled bar per item, from zero, the longest across the track', () => {
    render(<BarList label="6 Active" items={ITEMS} />);

    expect(bars()).toEqual([
      { label: 'Discovery', width: '100%', value: '4' },
      { label: 'Scoping', width: '50%', value: '2' },
      { label: 'Launch', width: '0%', value: '0' },
    ]);
  });

  it('keeps the "0" label when every bar is zero', () => {
    render(<BarList label="6 Active" items={ITEMS.map((item) => ({ ...item, value: 0 }))} />);

    expect(bars().map((bar) => bar.value)).toEqual(['0', '0', '0']);
  });

  it('prints the value label in place of the value', () => {
    render(<BarList label="6 Active" items={[{ ...ITEMS[0]!, valueLabel: '67%' }]} />);

    expect(bars()[0]?.value).toBe('67%');
  });

  it('makes a row with an href a link, and one without plain text', () => {
    render(
      <BarList
        label="6 Active"
        items={[ITEMS[0]!, { key: 'd', label: 'Testing', value: 1, color: 'var(--viz-context)' }]}
      />,
    );

    const list = screen.getByRole('list', { name: '6 Active' });
    expect(within(list).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(['/pipeline?stage=discovery']);
    expect(within(list).getByText('Testing').closest('a')).toBeNull();
  });

  it('has no axe violations', async () => {
    const { container } = render(<BarList label="6 Active" items={ITEMS} />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
