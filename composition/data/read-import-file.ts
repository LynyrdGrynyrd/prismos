/** PrismOS convention: no import file is read past this size. */
const IMPORT_LIMIT_BYTES = 4 * 1024 * 1024;

/**
 * The text of a file chosen for import, or the error to show. The size is
 * checked before reading, so an oversized file never reaches memory.
 */
export async function readImportFile(file: File): Promise<{ text: string } | { error: string }> {
  if (file.size > IMPORT_LIMIT_BYTES) return { error: `${file.name} is larger than the 4 MB import limit.` };
  try {
    return { text: await file.text() };
  } catch (err) {
    console.error('[import] Could not read the file.', err);
    return { error: `Could not read ${file.name}.` };
  }
}
