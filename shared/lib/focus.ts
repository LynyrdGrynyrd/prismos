/**
 * Moves focus to the page's h1, as after a route change. The h1 is focusable
 * only until it loses focus: the browser blurs an element the moment it stops
 * being focusable.
 */
export function focusPageHeading(): void {
  const h1 = document.querySelector('h1');
  if (!h1) return;
  h1.setAttribute('tabindex', '-1');
  h1.focus();
  if (document.activeElement === h1) h1.addEventListener('blur', () => h1.removeAttribute('tabindex'), { once: true });
  else h1.removeAttribute('tabindex');
}
