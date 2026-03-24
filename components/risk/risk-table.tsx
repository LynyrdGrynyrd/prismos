'use client';

import { useMemo, useState } from 'react';
import { ArrowUpDown } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useStore } from '@/store';
import type { RiskRegisterEntry } from '@/types/portfolio';
import type { RiskCellSelection } from './risk-matrix';

const EMPTY: never[] = [];

type RiskRow = RiskRegisterEntry & {
  score: number;
};

type SortKey = 'description' | 'likelihood' | 'impact' | 'score' | 'category' | 'owner' | 'status';

function severityVariant(score: number) {
  if (score >= 16) {
    return 'destructive' as const;
  }

  if (score >= 10) {
    return 'default' as const;
  }

  if (score >= 5) {
    return 'secondary' as const;
  }

  return 'outline' as const;
}

function compareRows(left: RiskRow, right: RiskRow, key: SortKey): number {
  switch (key) {
    case 'likelihood':
    case 'impact':
    case 'score':
      return left[key] - right[key];
    default:
      return (left[key] ?? '').localeCompare(right[key] ?? '');
  }
}

export function RiskTable({ selectedCell }: { selectedCell: RiskCellSelection | null }) {
  const portfolioConfig = useStore((state) => state.portfolioConfig);
  const risks = portfolioConfig?.riskRegister ?? EMPTY;
  const [sorting, setSorting] = useState<{ id: SortKey; desc: boolean }[]>([{ id: 'score', desc: true }]);

  const data = useMemo<RiskRow[]>(() => {
    const base = risks.map((risk) => ({
      ...risk,
      score: risk.likelihood * risk.impact,
    }));

    if (!selectedCell) {
      return base;
    }

    return base.filter(
      (risk) =>
        risk.likelihood === selectedCell.likelihood && risk.impact === selectedCell.impact,
    );
  }, [risks, selectedCell]);

  const sortedData = useMemo(() => {
    if (sorting.length === 0) return data;
    const { id, desc } = sorting[0];
    const multiplier = desc ? -1 : 1;
    return data.slice().sort((left, right) => compareRows(left, right, id) * multiplier);
  }, [data, sorting]);

  function toggleSort(key: SortKey) {
    setSorting((current) => {
      if (current.length > 0 && current[0].id === key) {
        return [{ id: key, desc: !current[0].desc }];
      }
      return [{ id: key, desc: false }];
    });
  }

  function sortDirection(key: SortKey): 'ascending' | 'descending' | 'none' {
    if (sorting.length > 0 && sorting[0].id === key) {
      return sorting[0].desc ? 'descending' : 'ascending';
    }
    return 'none';
  }

  return (
    <Card className="border-border/60 shadow-sm">
      <CardHeader>
        <CardTitle>
          Risk Register{selectedCell ? ` — L${selectedCell.likelihood} / I${selectedCell.impact}` : ''}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <SortableHead label="Description" sortKey="description" direction={sortDirection('description')} onSort={toggleSort} />
                <SortableHead label="Likelihood" sortKey="likelihood" direction={sortDirection('likelihood')} onSort={toggleSort} />
                <SortableHead label="Impact" sortKey="impact" direction={sortDirection('impact')} onSort={toggleSort} />
                <SortableHead label="Score" sortKey="score" direction={sortDirection('score')} onSort={toggleSort} />
                <SortableHead label="Category" sortKey="category" direction={sortDirection('category')} onSort={toggleSort} />
                <SortableHead label="Owner" sortKey="owner" direction={sortDirection('owner')} onSort={toggleSort} />
                <SortableHead label="Status" sortKey="status" direction={sortDirection('status')} onSort={toggleSort} />
                <TableHead scope="col">Mitigation</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedData.map((row) => (
                <TableRow key={row.id}>
                  <TableCell><div className="max-w-[320px] whitespace-normal font-medium">{row.description}</div></TableCell>
                  <TableCell>{row.likelihood}</TableCell>
                  <TableCell>{row.impact}</TableCell>
                  <TableCell><Badge variant={severityVariant(row.score)}>{row.score}</Badge></TableCell>
                  <TableCell><span className="capitalize">{row.category}</span></TableCell>
                  <TableCell>{row.owner}</TableCell>
                  <TableCell><Badge variant="outline">{row.status}</Badge></TableCell>
                  <TableCell><div className="max-w-[360px] whitespace-normal text-sm text-muted-foreground">{row.mitigation}</div></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

function SortableHead({
  label,
  sortKey,
  direction,
  onSort,
}: {
  label: string;
  sortKey: SortKey;
  direction: 'ascending' | 'descending' | 'none';
  onSort: (key: SortKey) => void;
}) {
  return (
    <TableHead scope="col" aria-sort={direction}>
      <Button
        variant="ghost"
        size="sm"
        className="-ml-3 h-8 px-3"
        aria-label={`Sort by ${label}`}
        onClick={() => onSort(sortKey)}
      >
        {label}
        <ArrowUpDown className="h-4 w-4" />
      </Button>
    </TableHead>
  );
}
