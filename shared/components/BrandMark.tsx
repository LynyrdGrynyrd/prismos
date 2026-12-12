import { useId } from 'react';

/**
 * The one PrismOS mark (U-29): the favicon prism (public/icon.svg), drawn inline. It is decoration;
 * the name sits beside it in text.
 */
export function BrandMark({ className }: { className?: string }) {
  // Gradient ids stay unique per mark, and safe inside url(#...).
  const id = useId().replace(/[^\w-]/g, '');
  return (
    <svg viewBox="0 0 512 512" fill="none" aria-hidden="true" data-testid="brand-mark" className={className}>
      <defs>
        <linearGradient id={`${id}-prism`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1e3a5f" />
          <stop offset="100%" stopColor="#2d5a8e" />
        </linearGradient>
        <linearGradient id={`${id}-light`} x1="0.5" y1="0" x2="0.5" y2="1">
          <stop offset="0%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      <polygon points="256,48 432,400 80,400" fill={`url(#${id}-prism)`} stroke="#1e3a5f" strokeWidth="8" />
      <polygon points="256,48 320,224 192,224" fill={`url(#${id}-light)`} opacity="0.85" />
      <polygon points="256,120 340,340 172,340" fill="none" stroke="#F59E0B" strokeWidth="3" opacity="0.4" />
      <line x1="120" y1="400" x2="392" y2="400" stroke="#F59E0B" strokeWidth="6" strokeLinecap="round" opacity="0.6" />
    </svg>
  );
}
