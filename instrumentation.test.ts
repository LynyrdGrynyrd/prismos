import { onRequestError } from './instrumentation';

const request = { path: '/dashboard?id=1', method: 'GET', headers: { cookie: 'session=secret', authorization: 'Bearer secret' } };
const context = {
  routerKind: 'App Router',
  routePath: '/dashboard',
  routeType: 'render',
  renderSource: 'server-rendering',
  revalidateReason: undefined,
} as const;

describe('onRequestError', () => {
  it('logs one JSON line with route, type, digest and message, never headers', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const error = Object.assign(new Error('boom'), { digest: '123' });

    await onRequestError(error, request, context);

    expect(consoleError).toHaveBeenCalledTimes(1);
    const line = String(consoleError.mock.calls[0]?.[0]);
    expect(JSON.parse(line)).toEqual({ route: '/dashboard', routeType: 'render', digest: '123', message: 'boom' });
    expect(line).not.toContain('secret');
    consoleError.mockRestore();
  });

  it('logs a thrown non-Error as its string', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    await onRequestError('plain', request, context);

    expect(JSON.parse(String(consoleError.mock.calls[0]?.[0]))).toEqual({ route: '/dashboard', routeType: 'render', message: 'plain' });
    consoleError.mockRestore();
  });
});
