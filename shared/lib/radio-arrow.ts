/**
 * The option an arrow key moves a radio group to (WAI-ARIA radio group): Right and Down go to the
 * next, Left and Up to the previous, wrapping at the ends. Null for any other key.
 */
export function radioArrowIndex(key: string, index: number, count: number): number | null {
  switch (key) {
    case 'ArrowRight':
    case 'ArrowDown':
      return (index + 1) % count;
    case 'ArrowLeft':
    case 'ArrowUp':
      return (index + count - 1) % count;
    default:
      return null;
  }
}
