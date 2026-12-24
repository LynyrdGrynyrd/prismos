import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({ on: false }));
vi.mock('@/platform/runtime/auth-flag', () => ({ isAuthEnabled: () => auth.on }));
vi.mock('@/composition/settings/SettingsTabs', () => ({ SettingsTabs: () => null }));

import SettingsPage from '../page';

describe('Settings', () => {
  it.each([
    ['DB mode', true, 1],
    ['localStorage mode', false, 0],
  ])('says what kind of mode it is in DB mode only: %s', (_mode, on, notices) => {
    auth.on = on;
    render(<SettingsPage />);
    expect(screen.queryAllByText(/experimental preview/)).toHaveLength(notices);
  });
});
