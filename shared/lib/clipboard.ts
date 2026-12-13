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

  // Legacy fallback: create a temporary textarea and execCommand
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    // Prevent scroll to bottom of page in MS Edge
    textarea.style.position = 'fixed';
    textarea.style.top = '0';
    textarea.style.left = '0';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const success = document.execCommand('copy');
    document.body.removeChild(textarea);
    return success;
  } catch {
    return false;
  }
}
