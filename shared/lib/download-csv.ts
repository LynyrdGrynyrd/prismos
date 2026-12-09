/**
 * Save text as a CSV download. The UTF-8 byte-order mark makes Excel read
 * accented names correctly instead of guessing the system code page.
 */
export function downloadCsv(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob(['\uFEFF', text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
