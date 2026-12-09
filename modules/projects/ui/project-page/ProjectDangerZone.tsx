'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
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
import { useStore } from '@/composition/store';
import type { PrismProject } from '@/modules/projects/model/prism-project';

/** Delete the project, after typing its name. Shown in edit mode only. */
export function ProjectDangerZone({ project }: { project: PrismProject }) {
  const router = useRouter();
const deletePrismProject = useStore((state) => state.deletePrismProject);
const [deleteConfirmText, setDeleteConfirmText] = useState('');

  return (
    <div className="bg-red-50/40 border border-red-200/60 rounded-lg p-4 mt-6 dark:bg-red-950/20 dark:border-red-800/30">
      <p className="text-sm font-semibold text-red-700 dark:text-red-400 mb-1">Danger Zone</p>
      <p className="text-xs text-muted-foreground mb-3">
        Permanently delete this project and all its evaluations. This cannot be undone.
      </p>
      <AlertDialog onOpenChange={() => setDeleteConfirmText('')}>
        <AlertDialogTrigger asChild>
          <Button variant="destructive" size="sm" className="border border-red-600">
            Delete Project
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete &ldquo;{project.name}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the project and all associated evaluations and financial data. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="px-1 py-2 space-y-2">
            <Label htmlFor="delete-confirm">
              Type <span className="font-mono font-semibold">{project.name}</span> to confirm
            </Label>
            <Input
              id="delete-confirm"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder={project.name}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleteConfirmText.trim() !== project.name.trim()}
              onClick={async () => {
                try {
                  deletePrismProject(project.id);
                  toast.success('Project deleted');
                  router.push('/pipeline');
                } catch {
                  toast.error('Failed to delete project');
                }
              }}
            >
              Delete Project
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
