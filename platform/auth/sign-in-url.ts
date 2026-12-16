/** The sign-in page, set to come back to this page once signed in (D-06). */
export function signInUrlForHere(): URL {
  return new URL(`/sign-in?callbackUrl=${encodeURIComponent(window.location.pathname)}`, window.location.origin);
}
