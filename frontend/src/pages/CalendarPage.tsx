import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Video, Clock } from 'lucide-react';
import { followUpsApi, interviewsApi } from '../services/endpoints';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { ErrorState, Skeleton } from '../components/ui/States';
import { formatDateTimeInZone } from '../utils/format';

interface CalendarEvent {
  id: string;
  kind: 'interview' | 'followup';
  dateKey: string;
  title: string;
  subtitle: string;
  timestamp: string;
  timeZone?: string;
  applicationId: number;
  completed?: boolean;
}

function toDateKey(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const CalendarPage: React.FC = () => {
  const [mode, setMode] = useState<'month' | 'week'>('month');
  const [cursor, setCursor] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState<string>(() => toDateKey(new Date()));

  const interviewsQuery = useQuery({
    queryKey: ['interviews', 'calendar'],
    queryFn: () => interviewsApi.list(),
  });

  const followUpsQuery = useQuery({
    queryKey: ['follow-ups', 'calendar'],
    queryFn: () => followUpsApi.list({ view: 'all' }),
  });

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    const push = (ev: CalendarEvent) => {
      const list = map.get(ev.dateKey) || [];
      list.push(ev);
      map.set(ev.dateKey, list);
    };

    for (const i of interviewsQuery.data || []) {
      const d = new Date(i.scheduledAt);
      push({
        id: `int-${i.id}`,
        kind: 'interview',
        dateKey: toDateKey(d),
        title: `${i.companyName}: ${i.roundName}`,
        subtitle: i.jobTitle,
        timestamp: i.scheduledAt,
        timeZone: i.timeZone,
        applicationId: i.applicationId,
      });
    }
    for (const f of followUpsQuery.data || []) {
      const d = new Date(f.dueAt);
      push({
        id: `fu-${f.id}`,
        kind: 'followup',
        dateKey: toDateKey(d),
        title: `Follow-up: ${f.companyName}`,
        subtitle: f.notes || f.jobTitle,
        timestamp: f.dueAt,
        applicationId: f.applicationId,
        completed: f.completed,
      });
    }
    return map;
  }, [interviewsQuery.data, followUpsQuery.data]);

  const visibleDays = useMemo(() => {
    const days: Date[] = [];
    if (mode === 'week') {
      const start = new Date(cursor);
      start.setDate(cursor.getDate() - cursor.getDay());
      for (let i = 0; i < 7; i++) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        days.push(d);
      }
    } else {
      const firstOfMonth = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
      const start = new Date(firstOfMonth);
      start.setDate(firstOfMonth.getDate() - firstOfMonth.getDay());
      for (let i = 0; i < 42; i++) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        days.push(d);
      }
    }
    return days;
  }, [cursor, mode]);

  const step = (dir: -1 | 1) => {
    const next = new Date(cursor);
    if (mode === 'week') {
      next.setDate(cursor.getDate() + dir * 7);
    } else {
      next.setMonth(cursor.getMonth() + dir);
    }
    setCursor(next);
  };

  const todayKey = toDateKey(new Date());
  const selectedEvents = eventsByDay.get(selectedDay) || [];

  const headerLabel =
    mode === 'month'
      ? cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
      : `Week of ${visibleDays[0].toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${visibleDays[6].toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;

  if (interviewsQuery.isError || followUpsQuery.isError) {
    return (
      <ErrorState
        onRetry={() => {
          interviewsQuery.refetch();
          followUpsQuery.refetch();
        }}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-ink-primary">{headerLabel}</h2>
          <p className="text-sm text-ink-secondary">Interviews and follow-ups in one monthly or weekly schedule.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-line bg-canvas-surface p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={() => setMode('month')}
              className={`rounded-md px-3 py-1.5 ${mode === 'month' ? 'bg-brand-600 text-white' : 'text-ink-secondary'}`}
            >
              Month
            </button>
            <button
              type="button"
              onClick={() => setMode('week')}
              className={`rounded-md px-3 py-1.5 ${mode === 'week' ? 'bg-brand-600 text-white' : 'text-ink-secondary'}`}
            >
              Week
            </button>
          </div>
          <Button variant="secondary" size="sm" onClick={() => step(-1)} aria-label="Previous period">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              const now = new Date();
              setCursor(now);
              setSelectedDay(toDateKey(now));
            }}
          >
            Today
          </Button>
          <Button variant="secondary" size="sm" onClick={() => step(1)} aria-label="Next period">
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {interviewsQuery.isLoading || followUpsQuery.isLoading ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <div className="grid gap-6 lg:grid-cols-4">
          <Card className="overflow-hidden lg:col-span-3">
            <div className="grid grid-cols-7 border-b border-line bg-canvas-subtle text-center text-xs font-semibold text-ink-secondary">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="py-2.5">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 divide-x divide-y divide-line">
              {visibleDays.map((day) => {
                const key = toDateKey(day);
                const dayEvents = eventsByDay.get(key) || [];
                const isOtherMonth = mode === 'month' && day.getMonth() !== cursor.getMonth();
                const isToday = key === todayKey;
                const isSelected = key === selectedDay;

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedDay(key)}
                    className={`flex min-h-[96px] flex-col p-2 text-left transition-colors ${
                      mode === 'week' ? 'min-h-[240px]' : ''
                    } ${isSelected ? 'bg-brand-50/60 dark:bg-indigo-950/30' : 'hover:bg-canvas-subtle/50'} ${
                      isOtherMonth ? 'opacity-45' : ''
                    }`}
                  >
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                        isToday ? 'bg-brand-600 text-white' : 'text-ink-primary'
                      }`}
                    >
                      {day.getDate()}
                    </span>
                    <div className="mt-1.5 w-full space-y-1">
                      {dayEvents.slice(0, mode === 'week' ? 6 : 3).map((ev) => (
                        <div
                          key={ev.id}
                          className={`truncate rounded px-1.5 py-0.5 text-[11px] font-medium ${
                            ev.kind === 'interview'
                              ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/60 dark:text-indigo-200'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200'
                          }`}
                        >
                          {ev.title}
                        </div>
                      ))}
                      {dayEvents.length > (mode === 'week' ? 6 : 3) && (
                        <span className="block text-[10px] font-medium text-ink-secondary">
                          +{dayEvents.length - (mode === 'week' ? 6 : 3)} more
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>

          <Card>
            <CardContent className="space-y-4 p-5">
              <div>
                <h3 className="text-sm font-semibold text-ink-primary">Selected Day</h3>
                <p className="text-xs text-ink-secondary">{selectedDay}</p>
              </div>
              {selectedEvents.length === 0 ? (
                <p className="text-xs text-ink-secondary">No interviews or follow-ups scheduled for this day.</p>
              ) : (
                <div className="space-y-3">
                  {selectedEvents.map((ev) => (
                    <div key={ev.id} className="rounded-lg border border-line bg-canvas p-3 text-xs">
                      <div className="flex items-center gap-1.5">
                        {ev.kind === 'interview' ? (
                          <Video className="h-3.5 w-3.5 text-brand-600" />
                        ) : (
                          <Clock className="h-3.5 w-3.5 text-status-warning" />
                        )}
                        <Badge tone={ev.kind === 'interview' ? 'brand' : 'warning'}>
                          {ev.kind === 'interview' ? 'Interview' : 'Follow-up'}
                        </Badge>
                      </div>
                      <Link
                        to={`/applications/${ev.applicationId}`}
                        className="mt-1.5 block font-semibold text-ink-primary hover:text-brand-600"
                      >
                        {ev.title}
                      </Link>
                      <p className="mt-0.5 text-ink-secondary">{ev.subtitle}</p>
                      <p className="mt-1 text-[11px] font-medium text-ink-secondary">
                        {formatDateTimeInZone(ev.timestamp, ev.timeZone)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};
