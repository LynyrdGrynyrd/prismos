'use client';

import Link from 'next/link';
import { useRef, useState, useSyncExternalStore } from 'react';
import type { ChangeEvent } from 'react';
import { Download, Upload, FileInput, FileSpreadsheet, Database, Trash2, Undo2 } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '@/composition/store';
import { PortfolioWorkbook } from '@/composition/connectors/DownloadWorkbook';
import { dataProblem } from '@/composition/data/data-problem';
import { deletePreviousData, getPreviousDataInfo, readPreviousData, subscribePreviousData, type PreviousUpdate } from '@/composition/data/previous-data';
import { exportProjectsToCsv } from '@/modules/projects/model';
import { downloadCsv } from '@/shared/lib/download-csv';
import { formatDate, todayIso } from '@/shared/lib/format-utils';
import { DEMO_SETS } from '@/composition/demo/demo-sets';
import { exportPortfolio } from '@/composition/data/ui/export-portfolio';
import { ReplaceAllDialog } from '@/composition/data/ui/ReplaceAllDialog';
import {
  clearAllRequest,
  csvUpdateRequest,
  demoRequest,
  importRequest,
  undoRequest,
  type CsvUpdate,
  type ImportProblems,
  type ReplaceAllRequest,
} from '@/composition/data/ui/replace-all-requests';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/shared/ui/alert-dialog';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/shared/ui/card';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';
import { allows } from '@/platform/auth/permissions';

function exportCsv(): void {
  const problem = dataProblem();
  if (problem) {
    toast.error(`Nothing was exported. ${problem}`);
    return;
  }
  downloadCsv(`pippin-projects-${todayIso()}.csv`, exportProjectsToCsv(useStore.getState().prismProjects));
  toast.success('Projects exported as CSV');
}

/** The copy the last import, sample data, Start Fresh or Clear All kept: put it back, or delete it. */
function PreviousDataCard({ onPutBack }: { onPutBack: (request: ReplaceAllRequest | PreviousUpdate) => void }) {
  const previous = useSyncExternalStore(subscribePreviousData, getPreviousDataInfo, () => null);
  if (!previous) return null;

  function putBack(): void {
    const copy = readPreviousData();
    if (copy) onPutBack('writes' in copy ? copy : undoRequest(copy));
    else toast.error('The previous data could not be read. Check browser storage and try again.');
  }

  function deleteCopy(): void {
    try {
      deletePreviousData();
    } catch {
      toast.error('This browser could not delete the copy. Check browser storage and try again.');
    }
  }

  return (
    <Card>
      <CardHeader>
        <SectionHeader title="Previous Data" className="mb-0" />
        <CardDescription>
          {`${previous.projects} ${previous.projects === 1 ? 'project' : 'projects'}, ${previous.isUpdate ? 'changed' : 'replaced'} by ${previous.replacedBy} on ${formatDate(previous.replacedAt)}.${previous.untilReload ? ' Reloading this page deletes the copy.' : ''}`}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-3">
        <Button variant="outline" onClick={putBack}>
          <Undo2 className="mr-2 h-4 w-4" aria-hidden="true" />
          Put Back
        </Button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="ghost">Delete Copy</Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete the previous data?</AlertDialogTitle>
              <AlertDialogDescription>It cannot be put back afterwards. The current data stays.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={deleteCopy}>
                Delete Copy
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}

export function DataManagementTab() {
  const canReplace = useStore((s) => allows(s.viewerRole, 'manage:settings'));
  const fileInputRef = useRef<HTMLInputElement>(null);
  const csvFileInputRef = useRef<HTMLInputElement>(null);
  const updateInputRef = useRef<HTMLInputElement>(null);
  const [request, setRequest] = useState<ReplaceAllRequest | ImportProblems | CsvUpdate | PreviousUpdate | null>(null);

  function handleFile(event: ChangeEvent<HTMLInputElement>, kind: 'json' | 'csv' | 'update'): void {
    const file = event.target.files?.[0];
    if (!file) return;
    void (kind === 'update' ? csvUpdateRequest(file) : importRequest(file, kind)).then((next) => {
      if ('error' in next) toast.error(next.error);
      else setRequest(next);
    });
    // Reset so the same file can be chosen again.
    event.target.value = '';
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <SectionHeader title="Export" className="mb-0" />
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" onClick={() => void exportPortfolio()} data-testid="export-json-btn">
              <Download className="mr-2 h-4 w-4" />
              Export JSON
            </Button>
            <Button variant="outline" onClick={exportCsv} data-testid="export-csv-btn">
              <FileSpreadsheet className="mr-2 h-4 w-4" />
              Export CSV
            </Button>
          </div>
          <PortfolioWorkbook />
        </CardContent>
      </Card>

      {/* Replacing the data is a director's: the API refuses everyone else. */}
      {canReplace && (
        <>
          <PreviousDataCard onPutBack={setRequest} />

          <Card>
            <CardHeader>
              <SectionHeader title="Import" className="mb-0" />
            </CardHeader>
            <CardContent className="space-y-3">
              <input
                ref={updateInputRef}
                type="file"
                accept=".csv"
                onChange={(event) => handleFile(event, 'update')}
                className="hidden"
                data-testid="update-csv-file-input"
              />
              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                onChange={(event) => handleFile(event, 'json')}
                className="hidden"
                data-testid="import-file-input"
              />
              <input
                ref={csvFileInputRef}
                type="file"
                accept=".csv"
                onChange={(event) => handleFile(event, 'csv')}
                className="hidden"
                data-testid="import-csv-file-input"
              />
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => updateInputRef.current?.click()} data-testid="update-csv-btn">
                  <FileSpreadsheet className="mr-2 h-4 w-4" />
                  Add and Update from CSV
                </Button>
                <Button
                  variant="outline"
                  onClick={() => csvFileInputRef.current?.click()}
                  data-testid="import-csv-btn"
                >
                  <FileSpreadsheet className="mr-2 h-4 w-4" />
                  Replace All with CSV
                </Button>
                <Button
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  data-testid="import-json-btn"
                >
                  <Upload className="mr-2 h-4 w-4" />
                  Replace All with JSON
                </Button>
                <Button variant="outline" asChild>
                  <Link href="/migration">
                    <FileInput className="mr-2 h-4 w-4" />
                    Import &amp; Reconcile Documents
                  </Link>
                </Button>
                <Button variant="ghost" size="sm" asChild>
                  <a href="/pippin-import-template.csv" download="pippin-import-template.csv">
                    <Download className="mr-2 h-4 w-4" />
                    Download Template
                  </a>
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <SectionHeader title="Demo Data" className="mb-0" />
              <CardDescription>
                Replaces all current data.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              {DEMO_SETS.map((demo) => (
                <Button
                  key={demo.id}
                  variant="outline"
                  onClick={() => setRequest(demoRequest(demo))}
                  data-testid={`load-demo-${demo.id}`}
                >
                  <Database className="mr-2 h-4 w-4" />
                  Load {demo.label}
                </Button>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <SectionHeader title="Danger Zone" className="mb-0" />
              <CardDescription>
                {isAuthEnabled()
                  ? "Delete the team's portfolio data on the server. One copy stays under Previous Data until you close this tab or sign out."
                  : 'Delete all portfolio data from this browser. One copy stays under Previous Data until you delete it.'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="destructive" onClick={() => setRequest(clearAllRequest())} data-testid="clear-all-btn">
                <Trash2 className="mr-2 h-4 w-4" />
                Clear All Data
              </Button>
            </CardContent>
          </Card>
        </>
      )}

      <ReplaceAllDialog request={request} onClose={() => setRequest(null)} />
    </div>
  );
}
