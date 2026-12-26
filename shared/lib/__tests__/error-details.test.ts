import { afterEach, describe, expect, it } from 'vitest';
import packageJson from '@/package.json';
import { errorDetails, issueUrl } from '../error-details';

describe('errorDetails', () => {
  it('says which build failed, where, when, in what browser and how', () => {
    window.history.replaceState(null, '', '/pipeline/proj-1?tour=2');
    const error = Object.assign(new TypeError('boom'), { digest: '123', stack: 'TypeError: boom\n    at x.js:1' });
    const text = errorDetails(error, new Date('2026-12-24T10:00:00Z'));
    expect(text.split('\n')).toEqual([
      `PrismOS ${packageJson.version}`,
      'Page: /pipeline/proj-1',
      'Time: 2026-12-24T10:00:00.000Z',
      `Browser: ${navigator.userAgent}`,
      'Error: TypeError: boom',
      'Digest: 123',
      '    at x.js:1',
    ]);
    window.history.replaceState(null, '', '/');
  });

  it('reads anything that was thrown', () => {
    expect(errorDetails('just a string')).toContain('Error: just a string');
    expect(errorDetails(undefined)).toContain('Error: undefined');
  });
});

describe('issueUrl', () => {
  afterEach(() => window.history.replaceState(null, '', '/'));

  const read = (url: string) => {
    const { origin, pathname, searchParams } = new URL(url);
    return { page: origin + pathname, title: searchParams.get('title'), body: searchParams.get('body') };
  };

  it('opens a new issue with the error, without the project, the address or a value the message quotes', () => {
    window.history.replaceState(null, '', '/pipeline/proj-secret-resin/prism?tour=2');
    const error = new SyntaxError('Unexpected token, "{"name":"Secret resin"}" in proj-secret-resin is not valid JSON');
    error.stack = `${String(error)}\n    at read (${window.location.origin}/_next/static/chunks/a.js:1:2)`;

    const { page, title, body } = read(issueUrl(error));

    expect(page).toBe('https://github.com/LynyrdGrynyrd/prismos/issues/new');
    expect(title).toBe('SyntaxError on /pipeline/[id]/prism');
    expect(body).toContain('Page: /pipeline/[id]/prism');
    expect(body).toContain('Error: SyntaxError: Unexpected token, "…" in [id] is not valid JSON');
    expect(body).toContain('at read (/_next/static/chunks/a.js:1:2)');
    expect(body).not.toMatch(/secret/i);
    expect(body).not.toContain(window.location.origin);
  });

  it('leaves out the id of a record in an API address, on any page', () => {
    window.history.replaceState(null, '', '/ideas');
    const { body } = read(issueUrl(new Error('The record was deleted: /api/dal/ideas/idea-secret-film?x=1')));
    expect(body).toContain('The record was deleted: /api/dal/ideas/[id]?x=1');
  });

  it('stays short enough for GitHub to open, through its sign-in page too, however long the stack', () => {
    const error = new Error('boom');
    error.stack = `Error: boom\n${'    at render (https://example.test/_next/static/chunks/0-abc.js:1:23456)\n'.repeat(400)}`;
    expect(encodeURIComponent(issueUrl(error)).length).toBeLessThan(8_000);
  });
});
