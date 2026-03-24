'use client';

import { Pencil, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatDate } from '@/lib/format-utils';
import type { GovernanceEvent } from '@/types/governance-event';

function daysUntil(date: string) {
  const now = new Date();
  const target = new Date(date);
  const diff = Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  return diff;
}

export function UpcomingEvents({
  events,
  onSelectEvent,
  onEdit,
  onDelete,
}: {
  events: GovernanceEvent[];
  onSelectEvent: (event: GovernanceEvent) => void;
  onEdit?: (event: GovernanceEvent) => void;
  onDelete?: (eventId: string) => void;
}) {
  const upcoming = events
    .filter((event) => !event.completed)
    .filter((event) => daysUntil(event.date) <= 30)
    .slice()
    .sort((left, right) => Date.parse(left.date) - Date.parse(right.date));

  return (
    <Card className="border-border/60 shadow-sm">
      <CardHeader>
        <CardTitle>Upcoming Events</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {upcoming.length > 0 ? upcoming.map((event) => {
          const countdown = daysUntil(event.date);
          return (
            <div key={event.id} className="rounded-lg border p-4 hover:bg-muted/30">
              <button type="button" onClick={() => onSelectEvent(event)} className="w-full text-left">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-medium">{event.title}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{formatDate(event.date)}{event.time ? ` • ${event.time}` : ''}</p>
                  </div>
                  <Badge variant={countdown < 0 ? 'destructive' : countdown === 0 ? 'default' : 'secondary'}>
                    {countdown < 0 ? `${Math.abs(countdown)}d overdue` : countdown === 0 ? 'Today' : `${countdown}d`}
                  </Badge>
                </div>
              </button>
              {(onEdit || onDelete) && (
                <div className="mt-3 flex gap-2">
                  {onEdit && (
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onEdit(event)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                  )}
                  {onDelete && (
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onDelete(event.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              )}
            </div>
          );
        }) : <p className="text-sm text-muted-foreground">No upcoming governance events in the next 30 days.</p>}
      </CardContent>
    </Card>
  );
}
