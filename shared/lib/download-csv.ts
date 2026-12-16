import { downloadFile } from './download-file';

/**
 * Save text as a CSV download. The UTF-8 byte-order mark makes Excel read
 * accented names correctly instead of guessing the system code page.
 */
export function downloadCsv(name: string, text: string): void {
  downloadFile(name, new Blob(['﻿', text], { type: 'text/csv;charset=utf-8' }));
}
