'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { Trash2 } from 'lucide-react';
import { PrismDrawer } from '@/components/prism/prism-drawer';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
} from '@/components/ui/alert-dialog';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { stageColor } from '@/lib/format-utils';
import { cn } from '@/lib/utils';
import { useStore } from '@/store';
import { useLegacyProject } from '@/store/legacy-hooks';
import { ActivityTab } from './activity-tab';
import { AiPromptsTab } from './ai-prompts-tab';
import { EvaluationsTab } from './evaluations-tab';
import { GateDecisionsTab } from './gate-decisions-tab';
import { OverviewTab } from './overview-tab';
import { RisksTab } from './risks-tab';
import { TasksTab } from './tasks-tab';

const FinancialsTab = dynamic(
  () => import('./financials-tab').then((m) => m.FinancialsTab),
  { ssr: false },
);

export function ProjectDetailDrawer({
  projectId,
  onClose,
}: {
  projectId: string | null;
  onClose: () => void;
}) {
  const [prismOpen, setPrismOpen] = useState(false);
  const project = useLegacyProject(projectId);
  const deleteProject = useStore((state) => state.deleteProject);

  return (
    <>
      <Sheet open={Boolean(projectId)} onOpenChange={(open) => { if (!open) onClose(); }}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:w-[60vw] sm:max-w-[980px]">
          {project ? (
            <>
              <SheetHeader className="pr-8">
                <div className="flex flex-wrap items-center gap-3">
                  <SheetTitle className="text-xl">{project.name}</SheetTitle>
                  <Badge className={cn('border-transparent', stageColor(project.stageId))}>
                    {project.stageId.replace(/-/g, ' ')}
                  </Badge>
                </div>
                <SheetDescription>{project.partnerName}</SheetDescription>
              </SheetHeader>

              <Tabs defaultValue="overview" className="mt-6">
                <TabsList className="grid h-auto w-full grid-cols-4 gap-1 md:grid-cols-8">
                  <TabsTrigger value="overview">Overview</TabsTrigger>
                  <TabsTrigger value="tasks">Tasks</TabsTrigger>
                  <TabsTrigger value="risks">Risks</TabsTrigger>
                  <TabsTrigger value="financials">Financials</TabsTrigger>
                  <TabsTrigger value="evaluations">Evaluations</TabsTrigger>
                  <TabsTrigger value="gates">Gate Decisions</TabsTrigger>
                  <TabsTrigger value="ai-prompts">AI Prompts</TabsTrigger>
                  <TabsTrigger value="activity">Activity</TabsTrigger>
                </TabsList>

                <TabsContent value="overview"><OverviewTab project={project} /></TabsContent>
                <TabsContent value="tasks"><TasksTab project={project} /></TabsContent>
                <TabsContent value="risks"><RisksTab project={project} /></TabsContent>
                <TabsContent value="financials"><FinancialsTab project={project} /></TabsContent>
                <TabsContent value="evaluations">
                  <EvaluationsTab project={project} onRunEvaluation={() => setPrismOpen(true)} />
                </TabsContent>
                <TabsContent value="gates"><GateDecisionsTab project={project} /></TabsContent>
                <TabsContent value="ai-prompts"><AiPromptsTab project={project} /></TabsContent>
                <TabsContent value="activity"><ActivityTab project={project} /></TabsContent>
              </Tabs>

              <div className="mt-8 border-t pt-4">
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive" size="sm">
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete Project
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete project?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This will permanently remove <strong>{project.name}</strong> and all associated data. This action cannot be undone.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        onClick={async () => {
                          try {
                            await deleteProject(project.id);
                            onClose();
                          } catch {
                            // Store already toasts on error
                          }
                        }}
                      >
                        Delete
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>

      <PrismDrawer
        open={prismOpen}
        onOpenChange={setPrismOpen}
        projectId={projectId}
      />
    </>
  );
}
