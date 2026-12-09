/**
 * PrismOS Settings Slice — UI preferences persisted to localStorage.
 *
 * Handles theme (light/dark) and onboarding tour state.
 * Persists to localStorage key `prismos-ui-settings` independently from
 * portfolio data — these are device-level preferences, not portfolio data.
 *
 * Zod safeParse on hydration. Falls back to safe defaults on parse failure.
 */

import { produce } from 'immer';
import { z } from '@/shared/lib/zod';
import type { StateCreator } from 'zustand';
import type { AppStore } from './index';

// ---------------------------------------------------------------------------
// localStorage key + schema
// ---------------------------------------------------------------------------

const STORAGE_KEY = 'prismos-ui-settings';

const UiSettingsSchema = z.object({
  theme: z.enum(['light', 'dark']),
  tourCompleted: z.boolean(),
});

type UiSettings = z.infer<typeof UiSettingsSchema>;

const DEFAULT_UI_SETTINGS: UiSettings = {
  theme: 'light',
  tourCompleted: false,
};

// ---------------------------------------------------------------------------
// localStorage helpers
// ---------------------------------------------------------------------------

function loadUiSettings(): UiSettings {
  if (typeof window === 'undefined') return DEFAULT_UI_SETTINGS;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_UI_SETTINGS;

    const parsed = JSON.parse(raw);
    const result = UiSettingsSchema.safeParse(parsed);

    if (result.success) {
      return result.data;
    }

    console.warn('[settings-slice] Validation failed on hydration, using defaults.', result.error.issues);
    return DEFAULT_UI_SETTINGS;
  } catch (error) {
    console.warn('[settings-slice] Failed to read from localStorage, using defaults.', error);
    return DEFAULT_UI_SETTINGS;
  }
}

function saveUiSettings(settings: UiSettings): void {
  if (typeof window === 'undefined') return;

  const result = UiSettingsSchema.safeParse(settings);
  if (!result.success) {
    console.error('[settings-slice] Validation failed on write.', result.error.issues);
    return;
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(result.data));
  } catch (error) {
    console.error('[settings-slice] Failed to write to localStorage.', error);
  }
}

// ---------------------------------------------------------------------------
// Slice interface
// ---------------------------------------------------------------------------

export interface SettingsSlice {
  /** Current UI theme. Applied via className on <html> or <body>. */
  theme: 'light' | 'dark';
  /** Whether the user has completed the guided tour. */
  tourCompleted: boolean;
  /** Load UI settings from localStorage (or use defaults). Call on first mount. */
  loadUiSettings: () => void;
  /** Toggle between light and dark theme and persist. */
  toggleTheme: () => void;
  /** Mark the guided tour as completed and persist. */
  completeTour: () => void;
}

// ---------------------------------------------------------------------------
// Slice creator
// ---------------------------------------------------------------------------

export const createSettingsSlice: StateCreator<AppStore, [], [], SettingsSlice> = (set) => ({
  theme: DEFAULT_UI_SETTINGS.theme,
  tourCompleted: DEFAULT_UI_SETTINGS.tourCompleted,

  loadUiSettings: () => {
    const settings = loadUiSettings();
    set({ theme: settings.theme, tourCompleted: settings.tourCompleted });
  },

  toggleTheme: () => {
    set(
      produce((state: SettingsSlice) => {
        state.theme = state.theme === 'light' ? 'dark' : 'light';
        saveUiSettings({ theme: state.theme, tourCompleted: state.tourCompleted });
      }),
    );
  },

  completeTour: () => {
    set(
      produce((state: SettingsSlice) => {
        state.tourCompleted = true;
        saveUiSettings({ theme: state.theme, tourCompleted: state.tourCompleted });
      }),
    );
  },
});
