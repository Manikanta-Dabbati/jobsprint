import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Search,
  Download,
  LayoutList,
  Kanban,
  Trash2,
  Edit3,
  Briefcase,
  ExternalLink,
} from 'lucide-react';
import { applicationsApi, type ApplicationFilters } from '../services/endpoints';
import {
  APPLICATION_STATUSES,
  STATUS_LABELS,
  type ApplicationStatus,
  type JobApplication,
  type Priority,
  type WorkMode,
} from '../types/api';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ApplicationStatusBadge, PriorityBadge } from '../components/ui/Badge';
import { ConfirmDialog } from '../components/ui/Dialog';
import { EmptyState, ErrorState, Pagination, Skeleton } from '../components/ui/States';
import { useToast } from '../components/ui/Toast';
import { ApplicationFormDialog } from '../features/applications/ApplicationFormDialog';
import { formatDate, formatEnumLabel, formatSalaryRange } from '../utils/format';

export const ApplicationsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [view, setView] = useState<'table' | 'kanban'>('table');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<ApplicationStatus | ''>('');
  const [priority, setPriority] = useState<Priority | ''>('');
  const [workMode, setWorkMode] = useState<WorkMode | ''>('');
  const [source, setSource] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState('updatedAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<JobApplication | null>(null);
  const [deleting, setDeleting] = useState<JobApplication | null>(null);
  const [exporting, setExporting] = useState(false);
  const [draggingId, setDraggingId] = useState<number | null>(null);

  const filters: ApplicationFilters = {
    q: search.trim() || undefined,
    status: status || undefined,
    priority: priority || undefined,
    workMode: workMode || undefined,
    source: source.trim() || undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
    page: view === 'kanban' ? 0 : page,
    size: view === 'kanban' ? 100 : 15,
    sortBy,
    sortDir,
  };

  const appsQuery = useQuery({
    queryKey: ['applications', filters],
    queryFn: () => applicationsApi.list(filters),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, nextStatus }: { id: number; nextStatus: ApplicationStatus }) =>
      applicationsApi.updateStatus(id, { status: nextStatus }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['applications'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      toast({
        tone: 'success',
        title: 'Status updated',
        description: `${updated.companyName} moved to ${STATUS_LABELS[updated.status]}`,
      });
    },
    onError: (err) => {
      toast({
        tone: 'error',
        title: 'Status update failed',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => applicationsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['applications'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      toast({ tone: 'success', title: 'Application deleted' });
      setDeleting(null);
    },
    onError: (err) => {
      toast({ tone: 'error', title: 'Delete failed', description: err instanceof Error ? err.message : '' });
    },
  });

  const handleExport = async () => {
    setExporting(true);
    try {
      const blob = await applicationsApi.exportCsv(filters);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'jobsprint-applications.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast({ tone: 'success', title: 'CSV exported', description: 'Your filtered applications have been downloaded.' });
    } catch (err) {
      toast({ tone: 'error', title: 'Export failed', description: err instanceof Error ? err.message : '' });
    } finally {
      setExporting(false);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setStatus('');
    setPriority('');
    setWorkMode('');
    setSource('');
    setDateFrom('');
    setDateTo('');
    setPage(0);
  };

  const items = appsQuery.data?.items || [];

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-ink-primary">Application Tracker</h2>
          <p className="text-sm text-ink-secondary">
            {appsQuery.data ? `${appsQuery.data.totalElements} tracked applications` : 'Manage your job pipeline'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-line bg-canvas-surface p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={() => setView('table')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 ${
                view === 'table' ? 'bg-brand-600 text-white' : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              <LayoutList className="h-3.5 w-3.5" /> Table
            </button>
            <button
              type="button"
              onClick={() => setView('kanban')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 ${
                view === 'kanban' ? 'bg-brand-600 text-white' : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              <Kanban className="h-3.5 w-3.5" /> Kanban
            </button>
          </div>
          <Button variant="secondary" size="sm" loading={exporting} onClick={handleExport}>
            <Download className="h-3.5 w-3.5" /> Export CSV
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> Add Application
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-secondary" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Search company, role, location, or skill..."
              aria-label="Search applications"
              className="w-full rounded-lg border border-line bg-canvas-surface py-2 pl-9 pr-3 text-sm text-ink-primary placeholder:text-ink-secondary/70 focus:border-brand-600 focus:outline-none"
            />
          </div>

          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as ApplicationStatus | '');
              setPage(0);
            }}
            aria-label="Filter by status"
            className="rounded-lg border border-line bg-canvas-surface px-3 py-2 text-sm text-ink-primary"
          >
            <option value="">All statuses</option>
            {APPLICATION_STATUSES.map((st) => (
              <option key={st} value={st}>
                {STATUS_LABELS[st]}
              </option>
            ))}
          </select>

          <select
            value={priority}
            onChange={(e) => {
              setPriority(e.target.value as Priority | '');
              setPage(0);
            }}
            aria-label="Filter by priority"
            className="rounded-lg border border-line bg-canvas-surface px-3 py-2 text-sm text-ink-primary"
          >
            <option value="">All priorities</option>
            <option value="HIGH">High priority</option>
            <option value="MEDIUM">Medium priority</option>
            <option value="LOW">Low priority</option>
          </select>

          <select
            value={workMode}
            onChange={(e) => {
              setWorkMode(e.target.value as WorkMode | '');
              setPage(0);
            }}
            aria-label="Filter by work mode"
            className="rounded-lg border border-line bg-canvas-surface px-3 py-2 text-sm text-ink-primary"
          >
            <option value="">All work modes</option>
            <option value="REMOTE">Remote</option>
            <option value="HYBRID">Hybrid</option>
            <option value="ON_SITE">On-site</option>
          </select>

          <input
            type="text"
            value={source}
            onChange={(e) => {
              setSource(e.target.value);
              setPage(0);
            }}
            placeholder="Source (e.g. LinkedIn)"
            aria-label="Filter by source"
            className="rounded-lg border border-line bg-canvas-surface px-3 py-2 text-sm text-ink-primary"
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-ink-secondary">
              From
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(0);
                }}
                className="rounded border border-line bg-canvas-surface px-2 py-1 text-ink-primary"
              />
            </label>
            <label className="flex items-center gap-1.5 text-ink-secondary">
              To
              <input
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPage(0);
                }}
                className="rounded border border-line bg-canvas-surface px-2 py-1 text-ink-primary"
              />
            </label>
            <select
              value={`${sortBy}:${sortDir}`}
              onChange={(e) => {
                const [f, d] = e.target.value.split(':');
                setSortBy(f);
                setSortDir(d as 'asc' | 'desc');
              }}
              aria-label="Sort applications"
              className="rounded border border-line bg-canvas-surface px-2 py-1 text-ink-primary"
            >
              <option value="updatedAt:desc">Recently updated</option>
              <option value="dateApplied:desc">Date applied (newest)</option>
              <option value="dateApplied:asc">Date applied (oldest)</option>
              <option value="companyName:asc">Company (A–Z)</option>
              <option value="salaryMax:desc">Salary (highest)</option>
            </select>
          </div>
          <button type="button" onClick={resetFilters} className="font-medium text-brand-600 hover:underline">
            Clear filters
          </button>
        </div>
      </Card>

      {/* Main Content */}
      {appsQuery.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : appsQuery.isError ? (
        <ErrorState
          title="Could not load applications"
          message={appsQuery.error instanceof Error ? appsQuery.error.message : 'Request failed.'}
          onRetry={() => appsQuery.refetch()}
        />
      ) : !items.length ? (
        <EmptyState
          icon={<Briefcase className="h-6 w-6" />}
          title="No matching applications"
          description="Add a new job application or relax your current search filters."
          action={
            <Button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> Add Application
            </Button>
          }
        />
      ) : view === 'table' ? (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-canvas-subtle text-xs font-semibold uppercase tracking-wide text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">Company & Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Work Mode</th>
                  <th className="px-4 py-3">Compensation</th>
                  <th className="px-4 py-3">Applied</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {items.map((app) => (
                  <tr key={app.id} className="hover:bg-canvas-subtle/50">
                    <td className="px-4 py-3.5">
                      <Link to={`/applications/${app.id}`} className="font-semibold text-ink-primary hover:text-brand-600">
                        {app.jobTitle}
                      </Link>
                      <div className="flex items-center gap-2 text-xs text-ink-secondary">
                        <span>{app.companyName}</span>
                        {app.jobLocation && <span>· {app.jobLocation}</span>}
                        {app.jobPostingUrl && (
                          <a
                            href={app.jobPostingUrl}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`Open ${app.companyName} posting`}
                            className="text-brand-600 hover:underline"
                          >
                            <ExternalLink className="inline h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <select
                        value={app.status}
                        onChange={(e) =>
                          statusMutation.mutate({ id: app.id, nextStatus: e.target.value as ApplicationStatus })
                        }
                        aria-label={`Change status for ${app.companyName} ${app.jobTitle}`}
                        className="rounded-lg border border-line bg-canvas-surface px-2 py-1 text-xs font-medium text-ink-primary"
                      >
                        {APPLICATION_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3.5">
                      <PriorityBadge priority={app.priority} />
                    </td>
                    <td className="px-4 py-3.5 text-xs text-ink-secondary">{formatEnumLabel(app.workMode)}</td>
                    <td className="px-4 py-3.5 text-xs text-ink-secondary">
                      {formatSalaryRange(app.salaryMin, app.salaryMax, app.salaryCurrency, app.payPeriod)}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-ink-secondary">
                      {formatDate(app.dateApplied || app.dateSaved)}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(app);
                            setFormOpen(true);
                          }}
                          aria-label={`Edit ${app.companyName}`}
                          className="rounded-lg p-1.5 text-ink-secondary hover:bg-canvas-subtle hover:text-ink-primary"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(app)}
                          aria-label={`Delete ${app.companyName}`}
                          className="rounded-lg p-1.5 text-ink-secondary hover:bg-red-50 hover:text-status-error dark:hover:bg-red-950/30"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {appsQuery.data && (
            <Pagination
              page={appsQuery.data.page}
              totalPages={appsQuery.data.totalPages}
              totalElements={appsQuery.data.totalElements}
              onPageChange={setPage}
            />
          )}
        </Card>
      ) : (
        /* Accessible Drag-and-Drop Kanban Board */
        <div className="flex gap-4 overflow-x-auto pb-4" aria-label="Application Kanban board">
          {APPLICATION_STATUSES.map((colStatus) => {
            const colItems = items.filter((a) => a.status === colStatus);
            return (
              <div
                key={colStatus}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const idStr = e.dataTransfer.getData('text/plain');
                  const id = Number(idStr) || draggingId;
                  if (id) {
                    const current = items.find((x) => x.id === id);
                    if (current && current.status !== colStatus) {
                      statusMutation.mutate({ id, nextStatus: colStatus });
                    }
                  }
                  setDraggingId(null);
                }}
                className="flex w-72 shrink-0 flex-col rounded-xl border border-line bg-canvas-subtle/60"
              >
                <div className="flex items-center justify-between border-b border-line px-3.5 py-2.5">
                  <ApplicationStatusBadge status={colStatus} />
                  <span className="text-xs font-semibold text-ink-secondary">{colItems.length}</span>
                </div>
                <div className="flex flex-1 flex-col gap-2.5 p-2.5">
                  {colItems.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-line py-6 text-center text-xs text-ink-secondary">
                      Drop card here
                    </p>
                  ) : (
                    colItems.map((app) => (
                      <div
                        key={app.id}
                        draggable
                        onDragStart={(e) => {
                          setDraggingId(app.id);
                          e.dataTransfer.setData('text/plain', String(app.id));
                        }}
                        onDragEnd={() => setDraggingId(null)}
                        className="cursor-grab rounded-lg border border-line bg-canvas-surface p-3 shadow-card active:cursor-grabbing"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            to={`/applications/${app.id}`}
                            className="text-sm font-semibold text-ink-primary hover:text-brand-600"
                          >
                            {app.jobTitle}
                          </Link>
                          <PriorityBadge priority={app.priority} />
                        </div>
                        <p className="mt-0.5 text-xs font-medium text-ink-secondary">{app.companyName}</p>
                        <p className="mt-1 text-[11px] text-ink-secondary">
                          {formatEnumLabel(app.workMode)} {app.jobLocation ? `· ${app.jobLocation}` : ''}
                        </p>
                        {/* Accessible keyboard alternative to drag-and-drop */}
                        <div className="mt-2.5 border-t border-line pt-2">
                          <label className="sr-only" htmlFor={`kanban-move-${app.id}`}>
                            Move {app.companyName} {app.jobTitle} to status
                          </label>
                          <select
                            id={`kanban-move-${app.id}`}
                            value={app.status}
                            onChange={(e) =>
                              statusMutation.mutate({ id: app.id, nextStatus: e.target.value as ApplicationStatus })
                            }
                            className="w-full rounded border border-line bg-canvas px-2 py-1 text-xs text-ink-primary"
                          >
                            {APPLICATION_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                Move to: {STATUS_LABELS[st]}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ApplicationFormDialog open={formOpen} onClose={() => setFormOpen(false)} editing={editing} />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
        loading={deleteMutation.isPending}
        title="Delete application?"
        description={`This will permanently remove "${deleting?.jobTitle}" at ${deleting?.companyName} along with its notes, status history, interviews, and follow-ups.`}
        confirmLabel="Delete application"
      />
    </div>
  );
};
