/**
 * Copies text to the system clipboard.
 *
 * Uses the modern navigator.clipboard.writeText API with a fallback to the
 * legacy document.execCommand approach for older browsers.
 *
 * @returns Promise<boolean> — true on success, false on failure.
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  // Modern clipboard API (requires secure context: HTTPS or localhost)
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy approach
    }
  }

  // Legacy fallback (no Clipboard API, e.g. plain HTTP): select a hidden span and set
  // the data in the copy event. Never focus a textarea: a dialog's focus trap takes
  // focus back, and execCommand then copies nothing yet reports success.
  const span = document.createElement('span');
  span.textContent = text;
  span.style.position = 'fixed';
  span.style.top = '0';
  span.style.opacity = '0';
  span.style.whiteSpace = 'pre';
  span.style.userSelect = 'text';
  const onCopy = (event: ClipboardEvent) => {
    event.clipboardData?.setData('text/plain', text);
    event.preventDefault();
  };
  const selection = document.getSelection();
  document.body.appendChild(span);
  document.addEventListener('copy', onCopy);
  try {
    const range = document.createRange();
    range.selectNodeContents(span);
    selection?.removeAllRanges();
    selection?.addRange(range);
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    document.removeEventListener('copy', onCopy);
    selection?.removeAllRanges();
    span.remove();
  }
}
