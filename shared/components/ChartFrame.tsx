'use client';

import { useId, useState, type ReactNode } from 'react';
import { Table2 } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';

export interface ChartTable {
  columns: ReadonlyArray<{ label: string; numeric?: boolean }>;
  /** Cells already formatted for display, in column order. */
  rows: ReadonlyArray<ReadonlyArray<string | number>>;
}

interface ChartFrameProps {
  /** Active title: the finding, computed from the data. */
  title: string;
  /** Units, when no axis title carries them. */
  subtitle?: string;
  /** Method, exclusions or disclaimers. Leave out when there is nothing to say. */
  notes?: ReactNode;
  /** The chart's numbers. Adds a Table toggle that swaps the chart for this table. */
  table?: ChartTable;
  /** Controls beside the Table toggle, such as an export button. */
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}

/**
 * Title, units, notes and a table view around one chart (AGENTS.md "Charts").
 */
export function ChartFrame({ title, subtitle, notes, table, actions, className, children }: ChartFrameProps) {
  const [showTable, setShowTable] = useState(false);
  const titleId = useId();
  const notesId = useId();

  return (
    <figure
      aria-labelledby={titleId}
      aria-describedby={notes ? notesId : undefined}
      className={cn('flex break-inside-avoid flex-col gap-3', className)}
    >
      {/* The controls wrap below the title once the title would get narrower than 12rem. */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-48">
          <h3 id={titleId} className="text-base font-semibold leading-snug">
            {title}
          </h3>
          {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-1 print:hidden">
          {actions}
          {table && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-pressed={showTable}
              onClick={() => setShowTable((v) => !v)}
              className="gap-1.5 aria-pressed:bg-secondary aria-pressed:hover:bg-secondary aria-pressed:hover:text-secondary-foreground"
            >
              <Table2 className="h-4 w-4" aria-hidden="true" />
              Table
            </Button>
          )}
        </div>
      </div>

      {table && showTable ? (
        <Table className="text-xs" scrollLabel={`${title}: table`}>
          <TableHeader>
            <TableRow>
              {table.columns.map((c) => (
                <TableHead
                  key={c.label}
                  scope="col"
                  className={cn('h-8 px-2', c.numeric && 'text-right')}
                >
                  {c.label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {table.rows.map((row, r) => (
              <TableRow key={r}>
                {row.map((cell, i) => (
                  <TableCell
                    key={i}
                    className={cn('px-2 py-1.5', table.columns[i]?.numeric && 'text-right tabular-nums')}
                  >
                    {cell}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        children
      )}

      {notes && (
        <p id={notesId} className="text-xs text-muted-foreground">
          {notes}
        </p>
      )}
    </figure>
  );
}
