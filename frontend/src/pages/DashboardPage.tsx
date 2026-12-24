import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  Plus,
  Briefcase,
  Send,
  SearchCheck,
  Video,
  Award,
  XCircle,
  Clock,
  Info,
  ArrowRight,
} from 'lucide-react';
import { analyticsApi, dashboardApi } from '../services/endpoints';
import { STATUS_LABELS, type ApplicationStatus } from '../types/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { ApplicationStatusBadge, Badge } from '../components/ui/Badge';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States';
import { ApplicationFormDialog } from '../features/applications/ApplicationFormDialog';
import { formatDate, formatDateTimeInZone } from '../utils/format';

type RangeKey = 'all' | '30d' | '90d' | 'ytd';

const CHART_COLORS = ['#4F46E5', '#0EA5E9', '#16A34A', '#D97706', '#DC2626', '#8B5CF6', '#14B8A6', '#64748B'];

function computeDateRange(range: RangeKey): { fromDate?: string; toDate?: string } {
  const now = new Date();
  const toDate = now.toISOString().slice(0, 10);
  if (range === 'all') return {};
  if (range === 'ytd') {
    return { fromDate: `${now.getFullYear()}-01-01`, toDate };
  }
  const days = range === '30d' ? 30 : 90;
  const from = new Date(now.getTime() - days * 86_400_000);
  return { fromDate: from.toISOString().slice(0, 10), toDate };
}

export const DashboardPage: React.FC = () => {
  const [range, setRange] = useState<RangeKey>('all');
  const [showDefinitions, setShowDefinitions] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  const dateParams = useMemo(() => computeDateRange(range), [range]);

  const summaryQuery = useQuery({
    queryKey: ['dashboard', 'summary', dateParams],
    queryFn: () => dashboardApi.summary(dateParams),
  });

  const recentQuery = useQuery({
    queryKey: ['dashboard', 'recent-applications'],
    queryFn: () => dashboardApi.recentApplications(6),
  });

  const interviewsQuery = useQuery({
    queryKey: ['dashboard', 'upcoming-interviews'],
    queryFn: () => dashboardApi.upcomingInterviews(5),
  });

  const activityGranularity = range === '30d' ? 'week' : 'month';
  const activityQuery = useQuery({
    queryKey: ['analytics', 'activity', activityGranularity, dateParams],
    queryFn: () => analyticsApi.activity({ granularity: activityGranularity, ...dateParams }),
  });

  const statusQuery = useQuery({
    queryKey: ['analytics', 'status-distribution', dateParams],
    queryFn: () => analyticsApi.statusDistribution(dateParams),
  });

  if (summaryQuery.isError) {
    return (
      <ErrorState
        title="Could not load dashboard"
        message={summaryQuery.error instanceof Error ? summaryQuery.error.message : 'Unable to reach the server.'}
        onRetry={() => {
          summaryQuery.refetch();
          recentQuery.refetch();
          interviewsQuery.refetch();
          activityQuery.refetch();
          statusQuery.refetch();
        }}
      />
    );
  }

  const s = summaryQuery.data;

  const statCards = [
    { label: 'Total Applications', value: s?.totalApplications ?? 0, icon: Briefcase, accent: 'text-brand-600' },
    { label: 'Submitted', value: s?.applicationsSubmitted ?? 0, icon: Send, accent: 'text-sky-600' },
    { label: 'Under Review', value: s?.underReview ?? 0, icon: SearchCheck, accent: 'text-indigo-600' },
    { label: 'Upcoming Interviews', value: s?.upcomingInterviews ?? 0, icon: Video, accent: 'text-status-warning' },
    { label: 'Offers Received', value: s?.offersReceived ?? 0, icon: Award, accent: 'text-status-success' },
    { label: 'Rejected', value: s?.rejectedApplications ?? 0, icon: XCircle, accent: 'text-status-error' },
    {
      label: 'Follow-ups Pending',
      value: s?.pendingFollowUps ?? 0,
      sub: s && s.overdueFollowUps > 0 ? `${s.overdueFollowUps} overdue` : 'On track',
      icon: Clock,
      accent: s && s.overdueFollowUps > 0 ? 'text-status-error' : 'text-ink-secondary',
    },
  ];

  const statusChartData = (statusQuery.data?.items || []).map((item) => ({
    name: STATUS_LABELS[item.label as ApplicationStatus] || item.label,
    value: item.count,
  }));

  return (
    <div className="space-y-6">
      {/* Header actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-ink-primary">Search Overview</h2>
          <p className="text-sm text-ink-secondary">Live metrics computed from your applications, interviews, and follow-ups.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-line bg-canvas-surface p-0.5 text-xs font-medium">
            {(
              [
                ['all', 'All time'],
                ['30d', '30 days'],
                ['90d', '90 days'],
                ['ytd', 'YTD'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setRange(key)}
                className={`rounded-md px-3 py-1.5 transition-colors ${
                  range === key ? 'bg-brand-600 text-white' : 'text-ink-secondary hover:text-ink-primary'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <Button variant="secondary" size="sm" onClick={() => setShowDefinitions((v) => !v)}>
            <Info className="h-3.5 w-3.5" />
            Definitions
          </Button>
          <Button size="sm" onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" />
            Quick Add Application
          </Button>
        </div>
      </div>

      {/* Metric definitions drawer */}
      {showDefinitions && s?.metricDefinitions && (
        <Card className="border-brand-200 bg-brand-50/40 dark:border-indigo-900 dark:bg-indigo-950/20">
          <CardContent className="p-4">
            <h3 className="text-sm font-semibold text-ink-primary">Metric Definitions</h3>
            <dl className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
              {Object.entries(s.metricDefinitions).map(([k, desc]) => (
                <div key={k}>
                  <dt className="font-semibold text-ink-primary">{k}</dt>
                  <dd className="text-ink-secondary">{desc}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      )}

      {/* KPI Grid */}
      {summaryQuery.isLoading ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-7">
          {Array.from({ length: 7 }).map((_, idx) => (
            <Skeleton key={idx} className="h-24 w-full" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-7">
          {statCards.map(({ label, value, sub, icon: Icon, accent }) => (
            <Card key={label}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-ink-secondary">{label}</span>
                  <Icon className={`h-4 w-4 ${accent}`} aria-hidden="true" />
                </div>
                <p className="mt-2 text-2xl font-bold text-ink-primary">{value}</p>
                {sub && <p className="mt-0.5 text-[11px] font-medium text-ink-secondary">{sub}</p>}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="min-w-0 lg:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Application Activity</CardTitle>
              <CardDescription>
                Applications, interviews, and offers by {range === '30d' ? 'week' : 'month'}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {activityQuery.isLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : !activityQuery.data?.points.length ? (
              <EmptyState
                title="No activity in this range"
                description="Add your first application to visualize your weekly and monthly job-search cadence."
                action={
                  <Button size="sm" onClick={() => setAddOpen(true)}>
                    <Plus className="h-4 w-4" /> Add application
                  </Button>
                }
              />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={activityQuery.data.points}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" />
                    <XAxis dataKey="period" tick={{ fontSize: 12, fill: 'var(--text-secondary)' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: 'var(--text-secondary)' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-default)',
                        borderRadius: '0.75rem',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="applications" name="Applications" fill="#4F46E5" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="interviews" name="Interviews" fill="#D97706" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="offers" name="Offers" fill="#16A34A" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <div>
              <CardTitle>Status Distribution</CardTitle>
              <CardDescription>Current pipeline breakdown</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {statusQuery.isLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : !statusChartData.length ? (
              <EmptyState
                title="No applications yet"
                description="Status distribution appears once you track at least one role."
              />
            ) : (
              <div className="space-y-4">
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={statusChartData} dataKey="value" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={2}>
                        {statusChartData.map((_, idx) => (
                          <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <ul className="space-y-1.5 text-xs">
                  {statusChartData.map((entry, idx) => (
                    <li key={entry.name} className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-ink-secondary">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                        />
                        {entry.name}
                      </span>
                      <span className="font-semibold text-ink-primary">{entry.value}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom lists: Recent Applications, Upcoming Interviews, Follow-ups Due Soon */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="min-w-0">
          <CardHeader>
            <div>
              <CardTitle>Recent Applications</CardTitle>
              <CardDescription>Most recently updated roles</CardDescription>
            </div>
            <Link to="/applications" className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline">
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {recentQuery.isLoading ? (
              <div className="space-y-3 p-5">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : !recentQuery.data?.length ? (
              <div className="p-5 text-center text-sm text-ink-secondary">No applications tracked yet.</div>
            ) : (
              <ul className="divide-y divide-line">
                {recentQuery.data.map((app) => (
                  <li key={app.id}>
                    <Link
                      to={`/applications/${app.id}`}
                      className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-canvas-subtle/60"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink-primary">{app.jobTitle}</p>
                        <p className="truncate text-xs text-ink-secondary">
                          {app.companyName} · {formatDate(app.dateApplied || app.dateSaved)}
                        </p>
                      </div>
                      <ApplicationStatusBadge status={app.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Upcoming Interviews</CardTitle>
              <CardDescription>Next scheduled rounds</CardDescription>
            </div>
            <Link to="/interviews" className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline">
              Manage <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {interviewsQuery.isLoading ? (
              <div className="space-y-3 p-5">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : !interviewsQuery.data?.length ? (
              <div className="p-5 text-center text-sm text-ink-secondary">No upcoming interviews scheduled.</div>
            ) : (
              <ul className="divide-y divide-line">
                {interviewsQuery.data.map((i) => (
                  <li key={i.id} className="px-5 py-3.5">
                    <p className="text-sm font-medium text-ink-primary">
                      {i.companyName} — {i.roundName}
                    </p>
                    <p className="text-xs text-ink-secondary">{i.jobTitle}</p>
                    <p className="mt-1 text-xs font-medium text-brand-600">
                      {formatDateTimeInZone(i.scheduledAt, i.timeZone)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Follow-ups Due Soon</CardTitle>
              <CardDescription>Overdue & next 7 days</CardDescription>
            </div>
            <Link to="/follow-ups" className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline">
              View queue <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {summaryQuery.isLoading ? (
              <div className="space-y-3 p-5">
                <Skeleton className="h-12 w-full" />
              </div>
            ) : !s?.followUpsDueSoon.length ? (
              <div className="p-5 text-center text-sm text-ink-secondary">No follow-ups due in the next 7 days.</div>
            ) : (
              <ul className="divide-y divide-line">
                {s.followUpsDueSoon.map((f) => (
                  <li key={f.id} className="px-5 py-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium text-ink-primary">{f.companyName}</p>
                      <Badge tone={f.overdue ? 'error' : 'warning'}>{f.overdue ? 'Overdue' : 'Due soon'}</Badge>
                    </div>
                    <p className="text-xs text-ink-secondary">{f.jobTitle}</p>
                    {f.notes && <p className="mt-1 line-clamp-2 text-xs text-ink-secondary">{f.notes}</p>}
                    <p className="mt-1 text-[11px] font-medium text-ink-secondary">
                      Due {formatDateTimeInZone(f.dueAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <ApplicationFormDialog open={addOpen} onClose={() => setAddOpen(false)} />
    </div>
  );
};
