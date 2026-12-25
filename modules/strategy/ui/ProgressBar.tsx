/** Progress from 0 to 100% as a filled part of a track, in a flex row beside the text that says the percent. */
export function ProgressBar({ percent }: { percent: number }) {
  return (
    <span aria-hidden="true" className="h-2 min-w-8 max-w-48 flex-1 basis-8 overflow-hidden rounded-full bg-muted [print-color-adjust:exact]">
      <span className="block h-full rounded-full [print-color-adjust:exact]" style={{ width: `${percent}%`, background: 'var(--viz-emphasis)' }} />
    </span>
  );
}
