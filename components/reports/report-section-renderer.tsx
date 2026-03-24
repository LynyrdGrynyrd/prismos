'use client';

import { Textarea } from '@/components/ui/textarea';
import type { ReportDataBlock } from '@/lib/report-data-assembler';
import type { ReportSection } from '@/types/report-template';

export function ReportSectionRenderer({
  section,
  rendered,
  editable,
  onNarrativeChange,
}: {
  section: ReportSection;
  rendered: ReportDataBlock;
  editable?: boolean;
  onNarrativeChange?: (value: string) => void;
}) {
  if (section.type === 'narrative') {
    return editable ? (
      <Textarea value={section.content ?? ''} onChange={(event) => onNarrativeChange?.(event.target.value)} className="min-h-[120px]" placeholder="Add narrative commentary" />
    ) : <p className="whitespace-pre-wrap text-sm text-muted-foreground">{section.content || 'No narrative added.'}</p>;
  }

  if (rendered.kind === 'metrics') {
    return (
      <div className="grid gap-3 md:grid-cols-2">
        {rendered.items.map((item) => (
          <div key={item.label} className="rounded-lg border bg-muted/30 p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{item.label}</p>
            <p className="mt-2 text-lg font-semibold">{item.value}</p>
            {item.detail ? <p className="mt-1 text-xs text-muted-foreground">{item.detail}</p> : null}
          </div>
        ))}
      </div>
    );
  }

  if (rendered.kind === 'rows') {
    return (
      <div className="overflow-x-auto rounded-lg border">
        <table className="min-w-full text-sm">
          <thead className="bg-muted/40 text-left">
            <tr>
              {rendered.columns.map((column) => <th key={column} className="px-3 py-2 font-medium">{column}</th>)}
            </tr>
          </thead>
          <tbody>
            {rendered.rows.map((row, index) => (
              <tr key={`${row.join('-')}-${index}`} className="border-t">
                {row.map((cell, cellIndex) => <td key={`${cell}-${cellIndex}`} className="px-3 py-2">{cell}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return <p className="text-sm text-muted-foreground">{rendered.text}</p>;
}
