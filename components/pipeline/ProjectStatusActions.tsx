'use client';

import { useState } from 'react';
import type { PrismProject } from '@/types/prism-project';
import { StageGateStageSchema } from '@/types/prism-project';
import type { StageGateStage } from '@/types/prism-project';
import { getGateForStage, getStageLabel } from '@/lib/stage-gate-linker';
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
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { RotateCcw } from 'lucide-react';
import { toast } from 'sonner';

interface ProjectStatusActionsProps {
  project: PrismProject;
  onUpdate: (patch: Partial<PrismProject>) => void;
}

export function ProjectStatusActions({ project, onUpdate }: ProjectStatusActionsProps) {
  const [recycleStage, setRecycleStage] = useState<StageGateStage | ''>('');
  const [recycleOpen, setRecycleOpen] = useState(false);

  const allStages = StageGateStageSchema.options;
  const currentIdx = allStages.indexOf(project.stage);
  const earlierStages = allStages.slice(0, currentIdx);

  const killedAt = (project as PrismProject & { killedAt?: string }).killedAt;
  const restoreExpired = killedAt
    ? Date.now() - new Date(killedAt).getTime() > 30 * 24 * 60 * 60 * 1000
    : false;

  function handleRecycle() {
    if (!recycleStage) return;
    onUpdate({
      stage: recycleStage,
      gateNumber: getGateForStage(recycleStage),
      status: 'active',
    });
    toast.success(`Project recycled to ${getStageLabel(recycleStage)}`);
    setRecycleOpen(false);
    setRecycleStage('');
  }

  const { status } = project;

  return (
    <div className="flex flex-wrap gap-2">
      {status === 'active' && (
        <>
          <Button variant="outline" size="sm" onClick={() => onUpdate({ status: 'on-hold' })}>
            Put On Hold
          </Button>
          <Button variant="outline" size="sm" onClick={() => onUpdate({ status: 'red-flag' })}>
            Raise Red Flag
          </Button>

          {/* Discontinue */}
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="sm">Discontinue</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Discontinue project?</AlertDialogTitle>
                <AlertDialogDescription>
                  This project will be discontinued. You can restore it within 30 days.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    onUpdate({ status: 'killed', killedAt: new Date().toISOString() } as Partial<PrismProject>);
                    toast.success('Project discontinued');
                  }}
                >
                  Discontinue
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          {/* Mark Complete */}
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="sm">Mark Complete</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Mark project as complete?</AlertDialogTitle>
                <AlertDialogDescription>
                  This marks the project as successfully completed. You can reopen it if needed.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() =>
                    onUpdate({ status: 'completed', completedAt: new Date().toISOString() } as Partial<PrismProject>)
                  }
                >
                  Mark Complete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          {/* Recycle */}
          {earlierStages.length > 0 && (
            <div className="flex items-center gap-2">
              <Select
                open={recycleOpen}
                onOpenChange={setRecycleOpen}
                value={recycleStage}
                onValueChange={(v) => setRecycleStage(v as StageGateStage)}
              >
                <SelectTrigger className="h-8 w-auto gap-1 text-xs px-3 rounded-full border">
                  <RotateCcw className="h-3 w-3" />
                  <SelectValue placeholder="Recycle to..." />
                </SelectTrigger>
                <SelectContent>
                  {earlierStages.map((s) => (
                    <SelectItem key={s} value={s}>
                      {getStageLabel(s)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {recycleStage && (
                <Button size="sm" onClick={handleRecycle}>
                  Confirm Recycle
                </Button>
              )}
            </div>
          )}
        </>
      )}

      {status === 'on-hold' && (
        <>
          <Button variant="outline" size="sm" onClick={() => onUpdate({ status: 'active' })}>
            Reactivate
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="sm">Discontinue</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Discontinue project?</AlertDialogTitle>
                <AlertDialogDescription>
                  This project will be discontinued. You can restore it within 30 days.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    onUpdate({ status: 'killed', killedAt: new Date().toISOString() } as Partial<PrismProject>);
                    toast.success('Project discontinued');
                  }}
                >
                  Discontinue
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      )}

      {status === 'red-flag' && (
        <>
          <Button variant="outline" size="sm" onClick={() => onUpdate({ status: 'active' })}>
            Reactivate
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="sm">Discontinue</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Discontinue project?</AlertDialogTitle>
                <AlertDialogDescription>
                  This project will be discontinued. You can restore it within 30 days.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    onUpdate({ status: 'killed', killedAt: new Date().toISOString() } as Partial<PrismProject>);
                    toast.success('Project discontinued');
                  }}
                >
                  Discontinue
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="sm">Mark Complete</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Mark project as complete?</AlertDialogTitle>
                <AlertDialogDescription>
                  This marks the project as successfully completed. You can reopen it if needed.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() =>
                    onUpdate({ status: 'completed', completedAt: new Date().toISOString() } as Partial<PrismProject>)
                  }
                >
                  Mark Complete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      )}

      {status === 'killed' && (
        <Button
          variant="outline"
          size="sm"
          disabled={restoreExpired}
          title={restoreExpired ? 'Restore window expired' : undefined}
          onClick={() => onUpdate({ status: 'active', killedAt: undefined } as Partial<PrismProject>)}
        >
          Restore
        </Button>
      )}

      {status === 'completed' && (
        <Button variant="outline" size="sm" onClick={() => onUpdate({ status: 'active' })}>
          Reopen
        </Button>
      )}
    </div>
  );
}
