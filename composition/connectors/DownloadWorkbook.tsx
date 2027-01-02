'use client';

import { useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { toast } from 'sonner';
import { dataProblem } from '@/composition/data/data-problem';
import { listProjects, settled } from '@/composition/mcp/portfolio-answers';
import { useStore } from '@/composition/store';
import { TermText } from '@/shared/components/Term';
import { downloadFile } from '@/shared/lib/download-file';
import { Checkbox } from '@/shared/ui/checkbox';
import { Label } from '@/shared/ui/label';
import { Button } from '@/shared/ui/button';
import type { connectorExamples } from './examples';

export function PortfolioWorkbook() {
  const count = useStore(s => s.isHydrated && !s.loadFailures.length ? s.prismProjects.length : 0);
  const hasSources = useStore(s => s.prismProjects.some(p => p.financials.importEvidence?.length));
  const [includeSources, setIncludeSources] = useState(false);
  if (!count) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="font-semibold">Current portfolio · {count} {count === 1 ? 'project' : 'projects'}</p>
        <p><TermText>Gate dates, ECV, PI, scores and versions</TermText></p>
        {hasSources && (
          <Label className="mt-3 flex items-center gap-2">
            <Checkbox checked={includeSources} onCheckedChange={value => setIncludeSources(value === true)} />
            Include imported sources, filenames and excerpts
          </Label>
        )}
      </div>
      <DownloadWorkbook includeSources={hasSources && includeSources} />
    </div>
  );
}

export function DownloadWorkbook({ projects, includeSources, compact }: {
  compact?: boolean;
  projects?: ReturnType<typeof connectorExamples>['projects'];
  includeSources?: boolean;
}) {
  const preparing = useRef(false);
  const [busy, setBusy] = useState(false);

  async function download() {
    if (preparing.current) return;
    preparing.current = true;
    setBusy(true);
    try {
      const { projectWorkbook } = await import('./workbook');
      if (!projects) {
        const problem = dataProblem();
        if (problem) {
          toast.error(problem);
          return;
        }
      }
      const { prismProjects, prismPortfolio, prismIdeas, gateReviews } = useStore.getState();
      const rows = projects ?? listProjects(settled({
        projects: prismProjects, portfolio: prismPortfolio, ideas: prismIdeas, gateReviews,
      }), {}).projects;
      const bytes = projectWorkbook(rows, !projects && includeSources ? prismProjects : []);
      const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      downloadFile(projects ? 'specialty-materials.xlsx' : 'pippin-portfolio.xlsx', new Blob([new Uint8Array(bytes)], { type }));
    } catch {
      toast.error('Could not prepare the workbook. Refresh the page and try again.');
    } finally {
      preparing.current = false;
      setBusy(false);
    }
  }

  return (
    <Button
      type="button"
      onClick={(event) => { if (event.detail <= 1) void download(); }}
      aria-busy={busy}
      aria-disabled={busy}
      variant={projects || compact ? 'outline' : 'default'}
      className="h-auto min-h-10 whitespace-normal aria-disabled:opacity-50"
    >
      <Download aria-hidden="true" /> {busy ? 'Preparing workbook…' : compact ? 'Excel' : projects ? 'Download sample workbook' : 'Download portfolio workbook'}
    </Button>
  );
}
