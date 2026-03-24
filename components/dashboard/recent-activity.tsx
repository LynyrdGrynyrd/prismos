'use client';

import { useMemo } from 'react';
import { Clock3 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { formatDate } from '@/lib/format-utils';
import { useStore } from '@/store';

export function RecentActivity() {
  const projects = useStore((state) => state.projects);

  const activities = useMemo(() => {
    return projects
      .flatMap((project) =>
        project.auditLog.map((entry) => ({
          projectId: project.id,
          projectName: project.name,
          timestamp: entry.timestamp,
          user: entry.user,
          change: entry.change,
        })),
      )
      .sort((left, right) => Date.parse(right.timestamp) - Date.parse(left.timestamp))
      .slice(0, 10);
  }, [projects]);

  return (
    <Card className="border-border/60 shadow-sm">
      <CardHeader>
        <CardTitle>Recent Activity</CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[320px] pr-4">
          <div className="space-y-4">
            {activities.map((activity) => (
              <div key={`${activity.projectId}-${activity.timestamp}-${activity.change}`} className="flex gap-3 rounded-lg border border-border/60 p-3">
                <div className="mt-0.5 rounded-full bg-muted p-2 text-muted-foreground">
                  <Clock3 className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium leading-none">{activity.projectName}</p>
                    <p className="text-xs text-muted-foreground">{formatDate(activity.timestamp)}</p>
                  </div>
                  <p className="mt-2 text-sm text-foreground/90">{activity.change}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{activity.user}</p>
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
