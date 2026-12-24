import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Edit3,
  Trash2,
  ExternalLink,
  Plus,
  Clock,
  Video,
  StickyNote,
  History,
  CheckCircle2,
} from 'lucide-react';
import { applicationsApi, followUpsApi, interviewsApi } from '../services/endpoints';
import { APPLICATION_STATUSES, STATUS_LABELS, type ApplicationStatus } from '../types/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { ApplicationStatusBadge, Badge, InterviewStatusBadge, PriorityBadge } from '../components/ui/Badge';
import { ConfirmDialog } from '../components/ui/Dialog';
import { ErrorState, Skeleton } from '../components/ui/States';
import { Input, Textarea } from '../components/ui/Input';
import { useToast } from '../components/ui/Toast';
import { ApplicationFormDialog } from '../features/applications/ApplicationFormDialog';
import { formatDate, formatDateTimeInZone, formatEnumLabel, formatSalaryRange, toLocalDateTimeInputValue } from '../utils/format';

export const ApplicationDetailPage: React.FC = () => {
  const { id } = useParams();
  const applicationId = Number(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [statusNote, setStatusNote] = useState('');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<number | null>(null);
  const [editNoteTitle, setEditNoteTitle] = useState('');
  const [editNoteContent, setEditNoteContent] = useState('');
  const [followUpDue, setFollowUpDue] = useState(() => toLocalDateTimeInputValue());
  const [followUpNotes, setFollowUpNotes] = useState('');

  const appQuery = useQuery({
    queryKey: ['applications', applicationId],
    queryFn: () => applicationsApi.getById(applicationId),
    enabled: Number.isFinite(applicationId),
  });

  const historyQuery = useQuery({
    queryKey: ['applications', applicationId, 'history'],
    queryFn: () => applicationsApi.history(applicationId),
    enabled: Number.isFinite(applicationId),
  });

  const notesQuery = useQuery({
    queryKey: ['applications', applicationId, 'notes'],
    queryFn: () => applicationsApi.listNotes(applicationId),
    enabled: Number.isFinite(applicationId),
  });

  const interviewsQuery = useQuery({
    queryKey: ['interviews', { applicationId }],
    queryFn: () => interviewsApi.list({ applicationId }),
    enabled: Number.isFinite(applicationId),
  });

  const followUpsQuery = useQuery({
    queryKey: ['follow-ups', { applicationId }],
    queryFn: () => followUpsApi.list({ applicationId }),
    enabled: Number.isFinite(applicationId),
  });

  const statusMutation = useMutation({
    mutationFn: (nextStatus: ApplicationStatus) =>
      applicationsApi.updateStatus(applicationId, { status: nextStatus, note: statusNote.trim() || undefined }),
    onSuccess: (updated) => {
      setStatusNote('');
      queryClient.invalidateQueries({ queryKey: ['applications'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      toast({ tone: 'success', title: `Moved to ${STATUS_LABELS[updated.status]}` });
    },
    onError: (err) => {
      toast({ tone: 'error', title: 'Status update failed', description: err instanceof Error ? err.message : '' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => applicationsApi.delete(applicationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['applications'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      toast({ tone: 'success', title: 'Application deleted' });
      navigate('/applications');
    },
    onError: (err) => {
      toast({ tone: 'error', title: 'Delete failed', description: err instanceof Error ? err.message : '' });
    },
  });

  const createNoteMutation = useMutation({
    mutationFn: () => applicationsApi.createNote(applicationId, { title: noteTitle.trim() || undefined, content: noteContent.trim() }),
    onSuccess: () => {
      setNoteTitle('');
      setNoteContent('');
      queryClient.invalidateQueries({ queryKey: ['applications', applicationId, 'notes'] });
      toast({ tone: 'success', title: 'Note saved' });
    },
    onError: (err) => {
      toast({ tone: 'error', title: 'Could not save note', description: err instanceof Error ? err.message : '' });
    },
  });

  const updateNoteMutation = useMutation({
    mutationFn: (noteId: number) =>
      applicationsApi.updateNote(noteId, {
        title: editNoteTitle.trim() || undefined,
        content: editNoteContent.trim(),
      }),
    onSuccess: () => {
      setEditingNoteId(null);
      setEditNoteTitle('');
      setEditNoteContent('');
      queryClient.invalidateQueries({ queryKey: ['applications', applicationId, 'notes'] });
      toast({ tone: 'success', title: 'Note updated' });
    },
    onError: (err) => {
      toast({ tone: 'error', title: 'Could not update note', description: err instanceof Error ? err.message : '' });
    },
  });

  const deleteNoteMutation = useMutation({
    mutationFn: (noteId: number) => applicationsApi.deleteNote(noteId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['applications', applicationId, 'notes'] });
      toast({ tone: 'success', title: 'Note removed' });
    },
    onError: (err) => {
      toast({ tone: 'error', title: 'Could not delete note', description: err instanceof Error ? err.message : '' });
    },
  });

  const createFollowUpMutation = useMutation({
    mutationFn: () =>
      followUpsApi.create(applicationId, {
        dueAt: new Date(followUpDue).toISOString(),
        notes: followUpNotes.trim() || undefined,
      }),
    onSuccess: () => {
      setFollowUpNotes('');
      queryClient.invalidateQueries({ queryKey: ['follow-ups'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast({ tone: 'success', title: 'Follow-up scheduled' });
    },
    onError: (err) => {
      toast({ tone: 'error', title: 'Could not schedule follow-up', description: err instanceof Error ? err.message : '' });
    },
  });

  const completeFollowUpMutation = useMutation({
    mutationFn: ({ fuId, completed }: { fuId: number; completed: boolean }) =>
      followUpsApi.update(fuId, { completed }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['follow-ups'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      toast({ tone: 'error', title: 'Could not update follow-up', description: err instanceof Error ? err.message : '' });
    },
  });

  if (appQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (appQuery.isError || !appQuery.data) {
    return <ErrorState title="Application not found" message="This application could not be loaded." onRetry={() => appQuery.refetch()} />;
  }

  const app = appQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link to="/applications" className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-ink-primary">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Applications
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <h2 className="text-2xl font-bold text-ink-primary">{app.jobTitle}</h2>
            <ApplicationStatusBadge status={app.status} />
            <PriorityBadge priority={app.priority} />
          </div>
          <p className="mt-1 text-sm text-ink-secondary">
            {app.companyName}
            {app.jobLocation ? ` · ${app.jobLocation}` : ''} · {formatEnumLabel(app.workMode)} · {formatEnumLabel(app.employmentType)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {app.jobPostingUrl && (
            <a href={app.jobPostingUrl} target="_blank" rel="noreferrer">
              <Button variant="secondary" size="sm">
                <ExternalLink className="h-3.5 w-3.5" /> Job Posting
              </Button>
            </a>
          )}
          <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
            <Edit3 className="h-3.5 w-3.5" /> Edit
          </Button>
          <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left column: Role overview & Notes */}
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Role Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-ink-secondary">Compensation</dt>
                  <dd className="font-medium text-ink-primary">
                    {formatSalaryRange(app.salaryMin, app.salaryMax, app.salaryCurrency, app.payPeriod)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-secondary">Source</dt>
                  <dd className="font-medium text-ink-primary">{app.applicationSource || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-secondary">Experience</dt>
                  <dd className="font-medium text-ink-primary">{app.experienceRequired || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-secondary">Date Saved</dt>
                  <dd className="font-medium text-ink-primary">{formatDate(app.dateSaved)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-secondary">Date Applied</dt>
                  <dd className="font-medium text-ink-primary">{formatDate(app.dateApplied)}</dd>
                </div>
              </dl>

              {app.requiredSkills.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-medium text-ink-secondary">Required Skills</p>
                  <div className="flex flex-wrap gap-1.5">
                    {app.requiredSkills.map((sk) => (
                      <Badge key={sk} tone="brand">
                        {sk}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {app.jobDescription && (
                <div>
                  <p className="mb-1.5 text-xs font-medium text-ink-secondary">Job Description</p>
                  <p className="whitespace-pre-wrap rounded-lg border border-line bg-canvas p-3.5 text-sm leading-relaxed text-ink-primary">
                    {app.jobDescription}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Notes */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <StickyNote className="h-4 w-4 text-brand-600" />
                <div>
                  <CardTitle>Application Notes</CardTitle>
                  <CardDescription>Capture recruiter feedback, salary details, and prep ideas.</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (noteContent.trim()) createNoteMutation.mutate();
                }}
                className="space-y-3 rounded-xl border border-line bg-canvas p-4"
              >
                <Input
                  placeholder="Note title (optional)"
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                />
                <Textarea
                  placeholder="Write a note for this application..."
                  rows={3}
                  required
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                />
                <div className="flex justify-end">
                  <Button type="submit" size="sm" loading={createNoteMutation.isPending}>
                    <Plus className="h-3.5 w-3.5" /> Add Note
                  </Button>
                </div>
              </form>

              {notesQuery.data?.length ? (
                <div className="space-y-3">
                  {notesQuery.data.map((note) => (
                    <div key={note.id} className="rounded-xl border border-line bg-canvas-surface p-4">
                      {editingNoteId === note.id ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (editNoteContent.trim()) {
                              updateNoteMutation.mutate(note.id);
                            }
                          }}
                          className="space-y-3"
                        >
                          <Input
                            aria-label="Edit note title"
                            placeholder="Note title (optional)"
                            value={editNoteTitle}
                            onChange={(e) => setEditNoteTitle(e.target.value)}
                          />
                          <Textarea
                            aria-label="Edit note content"
                            rows={3}
                            required
                            value={editNoteContent}
                            onChange={(e) => setEditNoteContent(e.target.value)}
                          />
                          <div className="flex justify-end gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              onClick={() => {
                                setEditingNoteId(null);
                                setEditNoteTitle('');
                                setEditNoteContent('');
                              }}
                            >
                              Cancel
                            </Button>
                            <Button type="submit" size="sm" loading={updateNoteMutation.isPending}>
                              Save Note
                            </Button>
                          </div>
                        </form>
                      ) : (
                        <>
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              {note.title && <h4 className="text-sm font-semibold text-ink-primary">{note.title}</h4>}
                              <p className="text-[11px] text-ink-secondary">{formatDateTimeInZone(note.createdAt)}</p>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingNoteId(note.id);
                                  setEditNoteTitle(note.title || '');
                                  setEditNoteContent(note.content);
                                }}
                                aria-label="Edit note"
                                className="rounded p-1 text-ink-secondary hover:text-ink-primary"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteNoteMutation.mutate(note.id)}
                                aria-label="Delete note"
                                className="rounded p-1 text-ink-secondary hover:text-status-error"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                          <p className="mt-2 whitespace-pre-wrap text-sm text-ink-primary">{note.content}</p>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-center text-sm text-ink-secondary">No notes yet.</p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right column: Quick Status, History Timeline, Linked Interviews & Follow-ups */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Update Status</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Input
                placeholder="Optional note for status timeline..."
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
              />
              <select
                value={app.status}
                onChange={(e) => statusMutation.mutate(e.target.value as ApplicationStatus)}
                aria-label="Application status"
                className="w-full rounded-lg border border-line bg-canvas-surface px-3 py-2 text-sm text-ink-primary"
              >
                {APPLICATION_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-brand-600" />
                <CardTitle>Status History</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              {historyQuery.data?.length ? (
                <ol className="relative space-y-4 border-l border-line pl-4">
                  {historyQuery.data.map((h) => (
                    <li key={h.id} className="relative">
                      <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-brand-600" />
                      <p className="text-xs font-semibold text-ink-primary">
                        {h.fromStatus ? `${STATUS_LABELS[h.fromStatus]} → ` : ''}
                        {STATUS_LABELS[h.toStatus]}
                      </p>
                      {h.note && <p className="mt-0.5 text-xs text-ink-secondary">{h.note}</p>}
                      <p className="mt-0.5 text-[11px] text-ink-secondary">{formatDateTimeInZone(h.changedAt)}</p>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-xs text-ink-secondary">No history entries yet.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Video className="h-4 w-4 text-brand-600" />
                <CardTitle>Interviews ({interviewsQuery.data?.length ?? 0})</CardTitle>
              </div>
              <Link to={`/interviews?applicationId=${app.id}`} className="text-xs font-medium text-brand-600 hover:underline">
                Schedule
              </Link>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {interviewsQuery.data?.length ? (
                interviewsQuery.data.map((i) => (
                  <div key={i.id} className="rounded-lg border border-line bg-canvas p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-ink-primary">
                        R{i.roundNumber}: {i.roundName}
                      </span>
                      <InterviewStatusBadge status={i.status} />
                    </div>
                    <p className="mt-1 text-ink-secondary">{formatDateTimeInZone(i.scheduledAt, i.timeZone)}</p>
                  </div>
                ))
              ) : (
                <p className="text-xs text-ink-secondary">No interviews scheduled for this role yet.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-brand-600" />
                <CardTitle>Follow-ups</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  createFollowUpMutation.mutate();
                }}
                className="space-y-2"
              >
                <Input type="datetime-local" value={followUpDue} onChange={(e) => setFollowUpDue(e.target.value)} required />
                <Input
                  placeholder="Follow-up note..."
                  value={followUpNotes}
                  onChange={(e) => setFollowUpNotes(e.target.value)}
                />
                <Button type="submit" size="sm" variant="secondary" loading={createFollowUpMutation.isPending} className="w-full">
                  <Plus className="h-3.5 w-3.5" /> Schedule Follow-up
                </Button>
              </form>

              {followUpsQuery.data?.map((f) => (
                <div key={f.id} className="flex items-start justify-between gap-2 rounded-lg border border-line bg-canvas p-2.5 text-xs">
                  <div>
                    <p className={f.completed ? 'line-through text-ink-secondary' : 'font-medium text-ink-primary'}>
                      {f.notes || 'Follow up'}
                    </p>
                    <p className="text-[11px] text-ink-secondary">{formatDateTimeInZone(f.dueAt)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => completeFollowUpMutation.mutate({ fuId: f.id, completed: !f.completed })}
                    aria-label={f.completed ? 'Reopen follow-up' : 'Complete follow-up'}
                    className={`rounded p-1 ${f.completed ? 'text-status-success' : 'text-ink-secondary hover:text-status-success'}`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      <ApplicationFormDialog open={editOpen} onClose={() => setEditOpen(false)} editing={app} />
      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => deleteMutation.mutate()}
        loading={deleteMutation.isPending}
        title="Delete application?"
        description={`Permanently delete ${app.jobTitle} at ${app.companyName} and all linked records?`}
        confirmLabel="Delete"
      />
    </div>
  );
};
