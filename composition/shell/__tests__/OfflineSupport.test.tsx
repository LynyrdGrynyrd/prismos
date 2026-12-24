import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const register = vi.fn();
const unregister = vi.fn();
const stores = new Set<string>();

/** The component as build b2 runs it, with the caches of older builds still there. */
async function open(env: Record<string, string>, saveData = false) {
  for (const [name, value] of Object.entries({ NODE_ENV: 'production', NEXT_PUBLIC_BUILD_ID: 'b2', ...env })) vi.stubEnv(name, value);
  vi.stubGlobal('caches', { keys: async () => [...stores], delete: async (key: string) => stores.delete(key) });
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: { register, getRegistrations: async () => [{ unregister }] },
  });
  Object.defineProperty(navigator, 'connection', { configurable: true, value: { saveData } });
  vi.resetModules();
  const { OfflineSupport } = await import('../OfflineSupport');
  return render(<OfflineSupport />);
}

describe('OfflineSupport', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    register.mockReset().mockResolvedValue(undefined);
    unregister.mockReset().mockResolvedValue(true);
    stores.clear();
    for (const key of ['app-b1', 'app-b2', 'someone-elses']) stores.add(key);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(navigator, 'serviceWorker');
    Reflect.deleteProperty(navigator, 'connection');
  });

  it('drops an older build at once, and saves this one after the page has loaded', async () => {
    await open({});
    await vi.advanceTimersByTimeAsync(0);
    expect([...stores]).toEqual(['app-b2', 'someone-elses']);
    expect(register).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(3000);
    expect(register.mock.calls).toEqual([['/sw.js?v=b2']]);
    expect(unregister).not.toHaveBeenCalled();
  });

  it.each([
    ['team mode', { NEXT_PUBLIC_AUTH_ENABLED: 'true' }],
    ['development', { NODE_ENV: 'development' }],
  ])('never runs in %s, and removes what an earlier deployment left', async (_mode, env) => {
    await open(env);
    await vi.advanceTimersByTimeAsync(5000);
    expect(register).not.toHaveBeenCalled();
    expect(unregister).toHaveBeenCalledOnce();
    expect([...stores]).toEqual(['someone-elses']);
  });

  it('downloads nothing extra when the visitor saves data', async () => {
    await open({}, true);
    await vi.advanceTimersByTimeAsync(5000);
    expect(register).not.toHaveBeenCalled();
  });
});
