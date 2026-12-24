/** Several times the largest export: a full browser holds about 5 million characters, 10 MB at most in a file. */
const IMPORT_LIMIT_MB = 25;

/**
 * The text of a file chosen for import, or the error to show. The size is
 * checked before reading, so an oversized file never reaches memory.
 */
export async function readImportFile(file: File): Promise<{ text: string } | { error: string }> {
  if (file.size > IMPORT_LIMIT_MB * 1024 * 1024) return { error: `${file.name} is larger than the ${IMPORT_LIMIT_MB} MB import limit.` };
  try {
    return { text: await file.text() };
  } catch (err) {
    console.error('[import] Could not read the file.', err);
    return { error: `Could not read ${file.name}.` };
  }
}
