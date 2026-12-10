import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RouteFocusManager } from '../RouteFocusManager';

const route = vi.hoisted(() => ({ pathname: '/pipeline' }));
vi.mock('next/navigation', () => ({ usePathname: () => route.pathname }));

// A fresh element each call: rerendering the same element object skips the render.
const page = () => (
  <>
    <RouteFocusManager />
    <h1>Project</h1>
    <button type="button">Elsewhere</button>
  </>
);

describe('RouteFocusManager', () => {
  afterEach(() => {
    route.pathname = '/pipeline';
    vi.restoreAllMocks();
  });

  it('focuses the h1 after a route change, focusable until focus leaves it', () => {
    const { rerender } = render(page());
    route.pathname = '/pipeline/proj-1';
    rerender(page());

    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1).toHaveFocus();
    expect(h1).toHaveAttribute('tabindex', '-1');

    screen.getByRole('button', { name: 'Elsewhere' }).focus();
    expect(h1).not.toHaveAttribute('tabindex');
  });

  it('leaves no tabindex on an h1 that does not take focus', () => {
    const { rerender } = render(page());
    vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(() => {});
    route.pathname = '/pipeline/proj-1';
    rerender(page());

    expect(screen.getByRole('heading', { level: 1 })).not.toHaveAttribute('tabindex');
  });
});
