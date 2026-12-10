import { describe, expect, it, vi } from 'vitest';

import { readImportFile } from '../read-import-file';

const LIMIT = 4 * 1024 * 1024;

function fileOfSize(size: number): File {
  const file = new File(['{}'], 'portfolio.json', { type: 'application/json' });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

describe('readImportFile', () => {
  it('refuses a file over 4 MB without reading it', async () => {
    const file = fileOfSize(LIMIT + 1);
    const text = vi.spyOn(file, 'text');

    expect(await readImportFile(file)).toEqual({ error: 'portfolio.json is larger than the 4 MB import limit.' });
    expect(text).not.toHaveBeenCalled();
  });

  it('reads a file of exactly 4 MB', async () => {
    expect(await readImportFile(fileOfSize(LIMIT))).toEqual({ text: '{}' });
  });

  it('reports a file the browser cannot read', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const file = fileOfSize(10);
    vi.spyOn(file, 'text').mockRejectedValue(new DOMException('gone', 'NotReadableError'));

    expect(await readImportFile(file)).toEqual({ error: 'Could not read portfolio.json.' });
    expect(error).toHaveBeenCalledOnce();
  });
});
