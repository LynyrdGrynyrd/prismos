import { describe, expect, it, vi } from 'vitest';

import { downloadCsv } from '../download-csv';

describe('downloadCsv', () => {
  it('starts the file with a UTF-8 byte-order mark so Excel reads accents', async () => {
    const blobs: Blob[] = [];
    URL.createObjectURL = vi.fn((blob: Blob) => {
      blobs.push(blob);
      return 'blob:csv';
    });
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    downloadCsv('projects.csv', 'name\nCafé');

    const bytes = new Uint8Array(await blobs[0]!.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(new TextDecoder().decode(bytes.slice(3))).toBe('name\nCafé');
    expect(blobs[0]?.type).toBe('text/csv;charset=utf-8');
    expect(click).toHaveBeenCalledOnce();
  });
});
