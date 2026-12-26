/** A list typed one entry to a line: trimmed, without the blank lines. */
export function linesOf(text: string): string[] {
  return text.split('\n').map((line) => line.trim()).filter((line) => line !== '');
}
