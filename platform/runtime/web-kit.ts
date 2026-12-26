/** Whether WebKit runs the page: Safari, and every browser on an iPhone. */
export function isWebKit(): boolean {
  return navigator.vendor.startsWith('Apple');
}
