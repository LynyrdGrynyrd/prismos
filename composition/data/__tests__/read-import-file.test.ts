import { describe, expect, it, vi } from 'vitest';

import { readImportFile } from '../read-import-file';

const LIMIT = 25 * 1024 * 1024;

function fileOfSize(size: number): File {
  const file = new File(['{}'], 'portfolio.json', { type: 'application/json' });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

describe('readImportFile', () => {
  it('refuses a file over 25 MB without reading it', async () => {
    const file = fileOfSize(LIMIT + 1);
    const read = vi.spyOn(file, 'arrayBuffer');

    expect(await readImportFile(file)).toEqual({ error: 'portfolio.json is larger than the 25 MB import limit.' });
    expect(read).not.toHaveBeenCalled();
  });

  it('reads a file of exactly 25 MB', async () => {
    expect(await readImportFile(fileOfSize(LIMIT))).toEqual({ text: '{}' });
  });

  it('reports a file the browser cannot read', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const file = fileOfSize(10);
    vi.spyOn(file, 'arrayBuffer').mockRejectedValue(new DOMException('gone', 'NotReadableError'));

    expect(await readImportFile(file)).toEqual({ error: 'Could not read portfolio.json.' });
    expect(error).toHaveBeenCalledOnce();
  });

  // Accents and units came out as "P\uFFFDte" without a word.
  it("reads the file Excel's plain CSV writes, in Windows-1252, as it does UTF-8", async () => {
    const text = 'Pâte à papier, Über-Film 50 µm, 10 €';
    const windows1252 = Uint8Array.from(text, (char) => (char === '€' ? 0x80 : char.charCodeAt(0)));

    expect(await readImportFile(new File([windows1252], 'excel.csv'))).toEqual({ text });
    expect(await readImportFile(new File([text], 'utf-8.csv'))).toEqual({ text });
    // The byte-order mark Excel puts before UTF-8 is no part of the first column's name.
    expect(await readImportFile(new File(['\uFEFF', text], 'utf-8-bom.csv'))).toEqual({ text });
  });
});
