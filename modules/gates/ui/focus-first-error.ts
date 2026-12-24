/**
 * Brings the first field a form marks invalid into view and focuses it, opening the section it sits
 * in, so an error is never off screen. The fields' order on the page is the order.
 */
export function focusFirstError(form: HTMLElement | null) {
  const invalid = form?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid="true"]');
  if (!invalid) return;
  const section = invalid.closest('details');
  if (section) section.open = true;
  // A radio group is invalid as a whole: its tab stop takes the focus.
  const target = invalid.matches('input, textarea, button') ? invalid : invalid.querySelector<HTMLElement>('[tabindex="0"], button, input');
  target?.scrollIntoView({ block: 'center' });
  target?.focus({ preventScroll: true });
}
