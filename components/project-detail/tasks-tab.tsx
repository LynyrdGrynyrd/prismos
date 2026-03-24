'use client';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import type { Project } from '@/types/project';
import { formatDate } from '@/lib/format-utils';
import { cn } from '@/lib/utils';

export function TasksTab({ project }: { project: Project }) {
  const completed = project.tasks.filter((task) => task.completed).length;
  const progress = project.tasks.length > 0 ? (completed / project.tasks.length) * 100 : 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Tasks</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Completion</span>
            <span className="font-medium">{completed}/{project.tasks.length}</span>
          </div>
          <Progress value={progress} className="h-2" />
        </div>

        <div className="space-y-3">
          {project.tasks.length > 0 ? project.tasks.map((task) => (
            <div key={task.id} className="rounded-lg border p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className={cn('font-medium', task.completed && 'line-through text-muted-foreground')}>
                    {task.description}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2 text-xs text-muted-foreground">
                    <span>Due {formatDate(task.dueDate)}</span>
                    {task.startDate ? <span>Start {formatDate(task.startDate)}</span> : null}
                    {task.assignedTo ? <span>Owner {task.assignedTo}</span> : null}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {task.priority ? <Badge variant="outline">{task.priority}</Badge> : null}
                  <Badge variant={task.completed ? 'secondary' : 'default'}>{task.completed ? 'Done' : 'Open'}</Badge>
                </div>
              </div>
              {task.dependencies?.length ? (
                <p className="mt-2 text-xs text-muted-foreground">Dependencies: {task.dependencies.join(', ')}</p>
              ) : null}
            </div>
          )) : <p className="text-sm text-muted-foreground">No tasks have been added yet.</p>}
        </div>
      </CardContent>
    </Card>
  );
}
