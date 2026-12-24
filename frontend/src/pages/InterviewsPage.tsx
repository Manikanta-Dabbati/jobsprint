import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Video, MapPin, Phone, Trash2, Edit3, CheckSquare, Square, CalendarClock, XCircle } from 'lucide-react';
import { applicationsApi, interviewsApi } from '../services/endpoints';
import type {
  Interview,
  InterviewMode,
  InterviewRequest,
  InterviewStatus,
  InterviewType,
} from '../types/api';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Select, Textarea } from '../components/ui/Input';
import { Badge, InterviewStatusBadge } from '../components/ui/Badge';
import { ConfirmDialog, Dialog } from '../components/ui/Dialog';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States';
import { useToast } from '../components/ui/Toast';
import {
  COMMON_TIME_ZONES,
  formatDateTimeInZone,
  formatDateTimeInputInZone,
  formatEnumLabel,
  zonedDateTimeInputToUtcIso,
} from '../utils/format';

const INTERVIEW_TYPES: InterviewType[] = [
  'SCREENING',
  'TECHNICAL',
  'SYSTEM_DESIGN',
  'BEHAVIORAL',
  'MANAGERIAL',
  'HR',
  'ONSITE',
  'CASE_STUDY',
  'FINAL',
  'OTHER',
];

export const InterviewsPage: React.FC = () => {
  const [params] = useSearchParams();
  const initialAppId = params.get('applicationId') ? Number(params.get('applicationId')) : undefined;
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [statusFilter, setStatusFilter] = useState<InterviewStatus | ''>('');
  const [modalOpen, setModalOpen] = useState(Boolean(initialAppId));
  const [editing, setEditing] = useState<Interview | null>(null);
  const [deleting, setDeleting] = useState<Interview | null>(null);

  // Form state
  const defaultTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const [applicationId, setApplicationId] = useState<string>(initialAppId ? String(initialAppId) : '');
  const [roundName, setRoundName] = useState('');
  const [roundNumber, setRoundNumber] = useState('1');
  const [interviewType, setInterviewType] = useState<InterviewType>('TECHNICAL');
  const [timeZone, setTimeZone] = useState(defaultTimeZone);
  const [scheduledAt, setScheduledAt] = useState(() => formatDateTimeInputInZone(null, defaultTimeZone));
  const [mode, setMode] = useState<InterviewMode>('ONLINE');
  const [meetingUrlOrLocation, setMeetingUrlOrLocation] = useState('');
  const [interviewerName, setInterviewerName] = useState('');
  const [preparationNotes, setPreparationNotes] = useState('');
  const [outcome, setOutcome] = useState('');
  const [status, setStatus] = useState<InterviewStatus>('SCHEDULED');
  const [checklist, setChecklist] = useState<Array<{ label: string; completed: boolean }>>(() =>
    initialAppId
      ? [
          { label: 'Research company product and recent news', completed: false },
          { label: 'Review role job description and project stories', completed: false },
        ]
      : []
  );
  const [newCheckItem, setNewCheckItem] = useState('');

  const interviewsQuery = useQuery({
    queryKey: ['interviews', { status: statusFilter }],
    queryFn: () => interviewsApi.list({ status: statusFilter || undefined }),
  });

  const appsQuery = useQuery({
    queryKey: ['applications', 'select-list'],
    queryFn: () => applicationsApi.list({ page: 0, size: 100 }),
  });

  const openCreate = (presetAppId?: number) => {
    setEditing(null);
    setApplicationId(presetAppId ? String(presetAppId) : String(appsQuery.data?.items[0]?.id || ''));
    setRoundName('');
    setRoundNumber('1');
    setInterviewType('TECHNICAL');
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    setTimeZone(tz);
    setScheduledAt(formatDateTimeInputInZone(null, tz));
    setMode('ONLINE');
    setMeetingUrlOrLocation('');
    setInterviewerName('');
    setPreparationNotes('');
    setOutcome('');
    setStatus('SCHEDULED');
    setChecklist([
      { label: 'Research company product and recent news', completed: false },
      { label: 'Review role job description and project stories', completed: false },
    ]);
    setModalOpen(true);
  };

  const openEdit = (i: Interview) => {
    setEditing(i);
    setApplicationId(String(i.applicationId));
    setRoundName(i.roundName);
    setRoundNumber(String(i.roundNumber));
    setInterviewType(i.interviewType);
    setTimeZone(i.timeZone);
    setScheduledAt(formatDateTimeInputInZone(i.scheduledAt, i.timeZone));
    setMode(i.mode);
    setMeetingUrlOrLocation(i.meetingUrlOrLocation || '');
    setInterviewerName(i.interviewerName || '');
    setPreparationNotes(i.preparationNotes || '');
    setOutcome(i.outcome || '');
    setStatus(i.status);
    setChecklist(i.checklistItems.map((c) => ({ label: c.label, completed: c.completed })));
    setModalOpen(true);
  };

  useEffect(() => {
    if (initialAppId && appsQuery.data?.items.length && !editing && !applicationId) {
      setApplicationId(String(initialAppId));
    }
  }, [initialAppId, appsQuery.data, editing, applicationId]);

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload: InterviewRequest = {
        roundName: roundName.trim(),
        roundNumber: Number(roundNumber) || 1,
        interviewType,
        scheduledAt: zonedDateTimeInputToUtcIso(scheduledAt, timeZone),
        timeZone,
        mode,
        meetingUrlOrLocation: meetingUrlOrLocation.trim() || null,
        interviewerName: interviewerName.trim() || null,
        preparationNotes: preparationNotes.trim() || null,
        outcome: outcome.trim() || null,
        status,
        checklistItems: checklist.filter((c) => c.label.trim()),
        version: editing?.version,
      };
      if (editing) {
        return interviewsApi.update(editing.id, payload);
      }
      return interviewsApi.create(Number(applicationId), payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['interviews'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      toast({ tone: 'success', title: editing ? 'Interview updated' : 'Interview scheduled' });
      setModalOpen(false);
    },
    onError: (err) => {
      toast({ tone: 'error', title: 'Could not save interview', description: err instanceof Error ? err.message : '' });
    },
  });

  const quickUpdateMutation = useMutation({
    mutationFn: ({ interview, patch }: { interview: Interview; patch: Partial<InterviewRequest> }) =>
      interviewsApi.update(interview.id, {
        roundName: interview.roundName,
        roundNumber: interview.roundNumber,
        interviewType: interview.interviewType,
        scheduledAt: interview.scheduledAt,
        timeZone: interview.timeZone,
        mode: interview.mode,
        meetingUrlOrLocation: interview.meetingUrlOrLocation,
        interviewerName: interview.interviewerName,
        preparationNotes: interview.preparationNotes,
        outcome: interview.outcome,
        status: interview.status,
        checklistItems: interview.checklistItems.map((c) => ({ label: c.label, completed: c.completed })),
        version: interview.version,
        ...patch,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['interviews'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      toast({ tone: 'error', title: 'Could not update interview', description: err instanceof Error ? err.message : '' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => interviewsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['interviews'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      toast({ tone: 'success', title: 'Interview deleted' });
      setDeleting(null);
    },
    onError: (err) => {
      toast({ tone: 'error', title: 'Could not delete interview', description: err instanceof Error ? err.message : '' });
    },
  });

  const modeIcon = (m: InterviewMode) => {
    if (m === 'IN_PERSON') return <MapPin className="h-3.5 w-3.5" />;
    if (m === 'PHONE') return <Phone className="h-3.5 w-3.5" />;
    return <Video className="h-3.5 w-3.5" />;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-ink-primary">Interviews</h2>
          <p className="text-sm text-ink-secondary">
            Manage interview rounds, preparation checklists, outcomes, and time zones.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as InterviewStatus | '')}
            aria-label="Filter interviews by status"
            className="rounded-lg border border-line bg-canvas-surface px-3 py-2 text-sm text-ink-primary"
          >
            <option value="">All statuses</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="RESCHEDULED">Rescheduled</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
          <Button size="sm" onClick={() => openCreate()} disabled={!appsQuery.data?.items.length}>
            <Plus className="h-4 w-4" /> Schedule Interview
          </Button>
        </div>
      </div>

      {interviewsQuery.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : interviewsQuery.isError ? (
        <ErrorState onRetry={() => interviewsQuery.refetch()} />
      ) : !interviewsQuery.data?.length ? (
        <EmptyState
          icon={<Video className="h-6 w-6" />}
          title="No interviews scheduled"
          description={
            appsQuery.data?.items.length
              ? 'Schedule your next interview round and keep your prep checklist in one place.'
              : 'Add a job application first, then schedule interview rounds for it.'
          }
          action={
            appsQuery.data?.items.length ? (
              <Button onClick={() => openCreate()}>
                <Plus className="h-4 w-4" /> Schedule Interview
              </Button>
            ) : (
              <Link to="/applications">
                <Button>Go to Applications</Button>
              </Link>
            )
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {interviewsQuery.data.map((interview) => {
            const doneCount = interview.checklistItems.filter((c) => c.completed).length;
            return (
              <Card key={interview.id}>
                <CardContent className="space-y-4 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="brand">Round {interview.roundNumber}</Badge>
                        <InterviewStatusBadge status={interview.status} />
                        <Badge tone="neutral">{formatEnumLabel(interview.interviewType)}</Badge>
                      </div>
                      <h3 className="mt-2 text-base font-semibold text-ink-primary">{interview.roundName}</h3>
                      <Link
                        to={`/applications/${interview.applicationId}`}
                        className="text-sm font-medium text-brand-600 hover:underline"
                      >
                        {interview.companyName} — {interview.jobTitle}
                      </Link>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(interview)}
                        aria-label={`Edit ${interview.roundName}`}
                        className="rounded-lg p-1.5 text-ink-secondary hover:bg-canvas-subtle hover:text-ink-primary"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(interview)}
                        aria-label={`Delete ${interview.roundName}`}
                        className="rounded-lg p-1.5 text-ink-secondary hover:bg-red-50 hover:text-status-error"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-2 rounded-lg border border-line bg-canvas p-3 text-xs sm:grid-cols-2">
                    <div>
                      <span className="text-ink-secondary">Scheduled ({interview.timeZone})</span>
                      <p className="font-semibold text-ink-primary">
                        {formatDateTimeInZone(interview.scheduledAt, interview.timeZone)}
                      </p>
                    </div>
                    <div>
                      <span className="text-ink-secondary">Mode & Details</span>
                      <p className="flex items-center gap-1.5 font-medium text-ink-primary">
                        {modeIcon(interview.mode)}
                        {formatEnumLabel(interview.mode)}
                        {interview.interviewerName ? ` · ${interview.interviewerName}` : ''}
                      </p>
                      {interview.meetingUrlOrLocation && (
                        <p className="truncate text-ink-secondary">{interview.meetingUrlOrLocation}</p>
                      )}
                    </div>
                  </div>

                  {interview.preparationNotes && (
                    <div className="text-xs">
                      <p className="font-semibold text-ink-primary">Preparation Notes</p>
                      <p className="mt-0.5 whitespace-pre-wrap text-ink-secondary">{interview.preparationNotes}</p>
                    </div>
                  )}

                  {interview.checklistItems.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-ink-primary">
                        Prep Checklist ({doneCount}/{interview.checklistItems.length})
                      </p>
                      {interview.checklistItems.map((item, idx) => (
                        <button
                          key={item.id ?? idx}
                          type="button"
                          onClick={() => {
                            const updated = interview.checklistItems.map((c, i) =>
                              i === idx ? { label: c.label, completed: !c.completed } : { label: c.label, completed: c.completed }
                            );
                            quickUpdateMutation.mutate({ interview, patch: { checklistItems: updated } });
                          }}
                          className="flex w-full items-center gap-2 rounded px-1.5 py-1 text-left text-xs hover:bg-canvas-subtle"
                        >
                          {item.completed ? (
                            <CheckSquare className="h-4 w-4 shrink-0 text-status-success" />
                          ) : (
                            <Square className="h-4 w-4 shrink-0 text-ink-secondary" />
                          )}
                          <span className={item.completed ? 'line-through text-ink-secondary' : 'text-ink-primary'}>
                            {item.label}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {interview.outcome && (
                    <div className="rounded-lg border border-green-200 bg-green-50/70 p-2.5 text-xs dark:border-green-900/50 dark:bg-green-950/20">
                      <span className="font-semibold text-ink-primary">Outcome: </span>
                      <span className="text-ink-secondary">{interview.outcome}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
                    {interview.status !== 'COMPLETED' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => quickUpdateMutation.mutate({ interview, patch: { status: 'COMPLETED' } })}
                      >
                        Mark completed
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => openEdit(interview)}>
                      <CalendarClock className="h-3.5 w-3.5" /> Reschedule / Edit
                    </Button>
                    {interview.status !== 'CANCELLED' && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => quickUpdateMutation.mutate({ interview, patch: { status: 'CANCELLED' } })}
                      >
                        <XCircle className="h-3.5 w-3.5" /> Cancel
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Schedule / Edit Modal */}
      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Interview Round' : 'Schedule Interview Round'}
        description="Timestamps are stored in UTC and displayed in your chosen interview time zone."
        size="lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="space-y-4"
        >
          {!editing && (
            <Select label="Application" required value={applicationId} onChange={(e) => setApplicationId(e.target.value)}>
              <option value="">Select an application...</option>
              {appsQuery.data?.items.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.companyName} — {a.jobTitle}
                </option>
              ))}
            </Select>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <Input
                label="Round name"
                required
                placeholder="e.g. Technical Deep Dive"
                value={roundName}
                onChange={(e) => setRoundName(e.target.value)}
              />
            </div>
            <Input
              label="Round #"
              type="number"
              min="1"
              max="50"
              value={roundNumber}
              onChange={(e) => setRoundNumber(e.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Select label="Interview type" value={interviewType} onChange={(e) => setInterviewType(e.target.value as InterviewType)}>
              {INTERVIEW_TYPES.map((t) => (
                <option key={t} value={t}>
                  {formatEnumLabel(t)}
                </option>
              ))}
            </Select>
            <Select label="Mode" value={mode} onChange={(e) => setMode(e.target.value as InterviewMode)}>
              <option value="ONLINE">Online</option>
              <option value="IN_PERSON">In person</option>
              <option value="PHONE">Phone</option>
            </Select>
            <Select label="Status" value={status} onChange={(e) => setStatus(e.target.value as InterviewStatus)}>
              <option value="SCHEDULED">Scheduled</option>
              <option value="RESCHEDULED">Rescheduled</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </Select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Date & time"
              type="datetime-local"
              required
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
            />
            <Select label="Time zone" required value={timeZone} onChange={(e) => setTimeZone(e.target.value)}>
              {!COMMON_TIME_ZONES.includes(timeZone) && <option value={timeZone}>{timeZone}</option>}
              {COMMON_TIME_ZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Meeting URL or location"
              placeholder="https://meet... or Office Address"
              value={meetingUrlOrLocation}
              onChange={(e) => setMeetingUrlOrLocation(e.target.value)}
            />
            <Input
              label="Interviewer name"
              placeholder="e.g. Jordan Lee (Engineering Manager)"
              value={interviewerName}
              onChange={(e) => setInterviewerName(e.target.value)}
            />
          </div>

          <Textarea
            label="Preparation notes"
            rows={3}
            value={preparationNotes}
            onChange={(e) => setPreparationNotes(e.target.value)}
          />

          <Textarea
            label="Outcome / Feedback"
            rows={2}
            placeholder="Record notes after the round finishes..."
            value={outcome}
            onChange={(e) => setOutcome(e.target.value)}
          />

          {/* Checklist Editor */}
          <div className="space-y-2 rounded-xl border border-line bg-canvas p-3.5">
            <p className="text-xs font-semibold text-ink-primary">Preparation Checklist</p>
            <div className="flex gap-2">
              <Input
                placeholder="Add checklist item..."
                value={newCheckItem}
                onChange={(e) => setNewCheckItem(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (newCheckItem.trim()) {
                      setChecklist((prev) => [...prev, { label: newCheckItem.trim(), completed: false }]);
                      setNewCheckItem('');
                    }
                  }
                }}
              />
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  if (newCheckItem.trim()) {
                    setChecklist((prev) => [...prev, { label: newCheckItem.trim(), completed: false }]);
                    setNewCheckItem('');
                  }
                }}
              >
                Add
              </Button>
            </div>
            <ul className="space-y-1">
              {checklist.map((item, idx) => (
                <li key={idx} className="flex items-center justify-between gap-2 text-xs">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={item.completed}
                      onChange={(e) =>
                        setChecklist((prev) =>
                          prev.map((c, i) => (i === idx ? { ...c, completed: e.target.checked } : c))
                        )
                      }
                    />
                    <span>{item.label}</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setChecklist((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-ink-secondary hover:text-status-error"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex justify-end gap-3 border-t border-line pt-4">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saveMutation.isPending} disabled={!editing && !applicationId}>
              {editing ? 'Save changes' : 'Schedule interview'}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
        loading={deleteMutation.isPending}
        title="Delete interview?"
        description={`Remove "${deleting?.roundName}" for ${deleting?.companyName}?`}
        confirmLabel="Delete"
      />
    </div>
  );
};
