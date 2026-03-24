'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { formatDate } from '@/lib/format-utils';
import type { GovernanceEvent } from '@/types/governance-event';

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function endOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0);
}

function sameDay(left: Date, right: Date) {
  return left.getFullYear() === right.getFullYear() && left.getMonth() === right.getMonth() && left.getDate() === right.getDate();
}

export function GovernanceCalendar({
  events,
  onSelectEvent,
}: {
  events: GovernanceEvent[];
  onSelectEvent: (event: GovernanceEvent | null) => void;
}) {
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  const { days, eventsByDay } = useMemo(() => {
    const first = startOfMonth(month);
    const last = endOfMonth(month);
    const gridStart = new Date(first);
    gridStart.setDate(first.getDate() - first.getDay());
    const gridEnd = new Date(last);
    gridEnd.setDate(last.getDate() + (6 - last.getDay()));

    const days: Date[] = [];
    const cursor = new Date(gridStart);
    while (cursor <= gridEnd) {
      days.push(new Date(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }

    const eventsByDay = days.map((day) => ({
      day,
      items: events.filter((event) => sameDay(new Date(event.date), day)),
    }));

    return { days, eventsByDay };
  }, [events, month]);

  const selectedEvents = selectedDate ? events.filter((event) => sameDay(new Date(event.date), selectedDate)) : [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Button variant="outline" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>Previous</Button>
        <p className="font-semibold">{month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</p>
        <Button variant="outline" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>Next</Button>
      </div>

      <div className="overflow-x-auto">
      <div className="grid grid-cols-7 gap-2 text-center text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => <div key={day}>{day}</div>)}
      </div>

      <div className="grid grid-cols-7 gap-2">
        {eventsByDay.map(({ day, items }) => {
          const inMonth = day.getMonth() === month.getMonth();
          return (
            <button
              key={day.toISOString()}
              type="button"
              onClick={() => setSelectedDate(day)}
              aria-label={`${day.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}${items.length > 0 ? `, ${items.length} event${items.length > 1 ? 's' : ''}` : ''}`}
              className={`min-h-[92px] rounded-lg border p-2 text-left ${inMonth ? 'bg-card' : 'bg-muted/30 text-muted-foreground'} ${selectedDate && sameDay(day, selectedDate) ? 'ring-2 ring-primary' : ''}`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-sm font-medium">{day.getDate()}</span>
                <div className="flex flex-wrap gap-1">
                  {items.slice(0, 3).map((event) => <span key={event.id} aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-primary" />)}
                </div>
              </div>
              <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                {items.slice(0, 2).map((event) => <p key={event.id} className="truncate">{event.title}</p>)}
              </div>
            </button>
          );
        })}
      </div>
      </div>

      <Card className="border-border/60 shadow-sm">
        <CardContent className="space-y-3 p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Selected Day</p>
          {selectedDate ? (
            selectedEvents.length > 0 ? selectedEvents.map((event) => (
              <button key={event.id} type="button" onClick={() => onSelectEvent(event)} className="w-full rounded-lg border p-3 text-left hover:bg-muted/30">
                <p className="font-medium">{event.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{formatDate(event.date)}{event.time ? ` • ${event.time}` : ''}</p>
              </button>
            )) : <p className="text-sm text-muted-foreground">No events on this day.</p>
          ) : <p className="text-sm text-muted-foreground">Select a day to view its events.</p>}
        </CardContent>
      </Card>
    </div>
  );
}
