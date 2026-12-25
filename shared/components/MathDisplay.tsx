import katex from 'katex';
import 'katex/dist/katex.min.css';

/** No hooks: a server page renders it to plain HTML, so KaTeX (75 KB) stays out of the browser. */
export function MathDisplay({ latex }: { latex: string }) {
  const html = katex.renderToString(latex, { displayMode: true, throwOnError: false });
  // A long formula scrolls in its own region instead of widening the page; focusable so the keyboard can scroll it.
  return (
    <div
      role="region"
      aria-label="Formula"
      tabIndex={0}
      className="overflow-x-auto rounded-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring py-3 text-center"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
