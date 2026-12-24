import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, CheckCircle2, RotateCcw, CalendarClock, Trash2, Clock } from 'lucide-react';
import { applicationsApi, followUpsApi } from '../services/endpoints';
import type { FollowUp } from '../types/api';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Input, Select, Textarea } from '../components/ui/Input';
import { ConfirmDialog, Dialog } from '../components/ui/Dialog';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States';
import { useToast } from '../components/ui/Toast';
import { formatDateTimeInZone, toLocalDateTimeInputValue } from '../utils/format';

const VIEWS = [
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'due_today', label: 'Due Today' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'completed', label: 'Completed' },
  { key: 'all', label: 'All' },
];

export const FollowUpsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [view, setView] = useState('upcoming');
  const [createOpen, setCreateOpen] = useState(false);
  const [rescheduling, setRescheduling] = useState<FollowUp | null>(null);
  const [deleting, setDeleting] = useState<FollowUp | null>(null);

  const [applicationId, setApplicationId] = useState('');
  const [dueAt, setDueAt] = useState(() => toLocalDateTimeInputValue());
  const [notes, setNotes] = useState('');

  const followUpsQuery = useQuery({
    queryKey: ['follow-ups', { view }],
    queryFn: () => followUpsApi.list({ view }),
  });

  const appsQuery = useQuery({
    queryKey: ['applications', 'select-list'],
    queryFn: () => applicationsApi.list({ page: 0, size: 100 }),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      followUpsApi.create(Number(applicationId), {
        dueAt: new Date(dueAt).toISOString(),
        notes: notes.trim() || undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['follow-ups'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast({ tone: 'success', title: 'Follow-up created' });
      setCreateOpen(false);
      setNotes('');
    },
    onError: (err) => {
      toast({ tone: 'error', title: 'Could not create follow-up', description: err instanceof Error ? err.message : '' });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: { dueAt?: string; notes?: string; completed?: boolean; version?: number } }) =>
      followUpsApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['follow-ups'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setRescheduling(null);
    },
    onError: (err) => {
      toast({ tone: 'error', title: 'Could not update follow-up', description: err instanceof Error ? err.message : '' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => followUpsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['follow-ups'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast({ tone: 'success', title: 'Follow-up deleted' });
      setDeleting(null);
    },
    onError: (err) => {
      toast({ tone: 'error', title: 'Could not delete follow-up', description: err instanceof Error ? err.message : '' });
    },
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-ink-primary">Follow-ups</h2>
          <p className="text-sm text-ink-secondary">Stay proactive with recruiters and hiring managers.</p>
        </div>
        <Button
          size="sm"
          disabled={!appsQuery.data?.items.length}
          onClick={() => {
            setApplicationId(String(appsQuery.data?.items[0]?.id || ''));
            setDueAt(toLocalDateTimeInputValue());
            setNotes('');
            setCreateOpen(true);
          }}
        >
          <Plus className="h-4 w-4" /> New Follow-up
        </Button>
      </div>

      <div className="flex flex-wrap gap-1.5 border-b border-line pb-3" role="tablist">
        {VIEWS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={view === tab.key}
            onClick={() => setView(tab.key)}
            className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${
              view === tab.key
                ? 'bg-brand-600 text-white'
                : 'text-ink-secondary hover:bg-canvas-subtle hover:text-ink-primary'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {followUpsQuery.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : followUpsQuery.isError ? (
        <ErrorState onRetry={() => followUpsQuery.refetch()} />
      ) : !followUpsQuery.data?.length ? (
        <EmptyState
          icon={<Clock className="h-6 w-6" />}
          title={`No ${view.replace('_', ' ')} follow-ups`}
          description="Schedule follow-up reminders on any application so nothing slips through the cracks."
        />
      ) : (
        <Card className="divide-y divide-line">
          {followUpsQuery.data.map((f) => (
            <div key={f.id} className="flex flex-wrap items-start justify-between gap-4 p-4 sm:p-5">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to={`/applications/${f.applicationId}`}
                    className="text-sm font-semibold text-ink-primary hover:text-brand-600"
                  >
                    {f.companyName} — {f.jobTitle}
                  </Link>
                  {f.completed ? (
                    <Badge tone="success">Completed</Badge>
                  ) : f.overdue ? (
                    <Badge tone="error">Overdue</Badge>
                  ) : (
                    <Badge tone="warning">Pending</Badge>
                  )}
                </div>
                {f.notes && <p className="mt-1 text-sm text-ink-secondary">{f.notes}</p>}
                <p className="mt-1.5 text-xs text-ink-secondary">
                  Due: <span className="font-medium text-ink-primary">{formatDateTimeInZone(f.dueAt)}</span>
                  {f.completedAt && ` · Completed ${formatDateTimeInZone(f.completedAt)}`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant={f.completed ? 'secondary' : 'primary'}
                  onClick={() =>
                    updateMutation.mutate({
                      id: f.id,
                      data: { completed: !f.completed, version: f.version },
                    })
                  }
                >
                  {f.completed ? (
                    <>
                      <RotateCcw className="h-3.5 w-3.5" /> Reopen
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" /> Complete
                    </>
                  )}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setRescheduling(f);
                    setDueAt(toLocalDateTimeInputValue(f.dueAt));
                    setNotes(f.notes || '');
                  }}
                >
                  <CalendarClock className="h-3.5 w-3.5" /> Reschedule
                </Button>
                <button
                  type="button"
                  onClick={() => setDeleting(f)}
                  aria-label="Delete follow-up"
                  className="rounded-lg p-1.5 text-ink-secondary hover:bg-red-50 hover:text-status-error"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </Card>
      )}

      {/* Create Dialog */}
      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} title="Create Follow-up">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-4"
        >
          <Select label="Application" required value={applicationId} onChange={(e) => setApplicationId(e.target.value)}>
            <option value="">Select an application...</option>
            {appsQuery.data?.items.map((a) => (
              <option key={a.id} value={a.id}>
                {a.companyName} — {a.jobTitle}
              </option>
            ))}
          </Select>
          <Input label="Due date & time" type="datetime-local" required value={dueAt} onChange={(e) => setDueAt(e.target.value)} />
          <Textarea label="Notes" placeholder="What should you follow up on?" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createMutation.isPending} disabled={!applicationId}>
              Create Follow-up
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Reschedule Dialog */}
      <Dialog open={Boolean(rescheduling)} onClose={() => setRescheduling(null)} title="Reschedule Follow-up">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (rescheduling) {
              updateMutation.mutate({
                id: rescheduling.id,
                data: {
                  dueAt: new Date(dueAt).toISOString(),
                  notes: notes.trim(),
                  version: rescheduling.version,
                },
              });
            }
          }}
          className="space-y-4"
        >
          <Input label="New due date & time" type="datetime-local" required value={dueAt} onChange={(e) => setDueAt(e.target.value)} />
          <Textarea label="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRescheduling(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={updateMutation.isPending}>
              Save changes
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
        loading={deleteMutation.isPending}
        title="Delete follow-up?"
        description="This follow-up reminder will be permanently removed."
        confirmLabel="Delete"
      />
    </div>
  );
};
