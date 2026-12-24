import React, { useState } from 'react';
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
import { Info } from 'lucide-react';
import { analyticsApi } from '../services/endpoints';
import { STATUS_LABELS, type ApplicationStatus } from '../types/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States';
import { formatEnumLabel } from '../utils/format';

const COLORS = ['#4F46E5', '#0EA5E9', '#16A34A', '#D97706', '#DC2626', '#8B5CF6', '#14B8A6'];

export const AnalyticsPage: React.FC = () => {
  const [granularity, setGranularity] = useState<'month' | 'week'>('month');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [source, setSource] = useState('');

  const params = {
    fromDate: fromDate || undefined,
    toDate: toDate || undefined,
    source: source.trim() || undefined,
  };

  const activityQuery = useQuery({
    queryKey: ['analytics', 'activity', granularity, params],
    queryFn: () => analyticsApi.activity({ granularity, ...params }),
  });
  const statusQuery = useQuery({
    queryKey: ['analytics', 'status', params],
    queryFn: () => analyticsApi.statusDistribution(params),
  });
  const sourcesQuery = useQuery({
    queryKey: ['analytics', 'sources', params],
    queryFn: () => analyticsApi.sources(params),
  });
  const funnelQuery = useQuery({
    queryKey: ['analytics', 'funnel', params],
    queryFn: () => analyticsApi.funnel(params),
  });
  const conversionQuery = useQuery({
    queryKey: ['analytics', 'conversion', params],
    queryFn: () => analyticsApi.conversion(params),
  });

  if (conversionQuery.isError) {
    return (
      <ErrorState
        title="Could not load analytics"
        onRetry={() => {
          activityQuery.refetch();
          statusQuery.refetch();
          sourcesQuery.refetch();
          funnelQuery.refetch();
          conversionQuery.refetch();
        }}
      />
    );
  }

  const c = conversionQuery.data;

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-ink-primary">Hiring Analytics</h2>
          <p className="text-sm text-ink-secondary">
            Computed from your applications, status history timeline, and scheduled interviews.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="inline-flex rounded-lg border border-line bg-canvas-surface p-0.5 font-medium">
            <button
              type="button"
              onClick={() => setGranularity('month')}
              className={`rounded-md px-3 py-1.5 ${granularity === 'month' ? 'bg-brand-600 text-white' : 'text-ink-secondary'}`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setGranularity('week')}
              className={`rounded-md px-3 py-1.5 ${granularity === 'week' ? 'bg-brand-600 text-white' : 'text-ink-secondary'}`}
            >
              Weekly
            </button>
          </div>
          <input
            type="date"
            aria-label="Analytics start date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="rounded-lg border border-line bg-canvas-surface px-2.5 py-1.5 text-ink-primary"
          />
          <input
            type="date"
            aria-label="Analytics end date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="rounded-lg border border-line bg-canvas-surface px-2.5 py-1.5 text-ink-primary"
          />
          <input
            type="text"
            aria-label="Filter by application source"
            placeholder="Filter by source..."
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className="rounded-lg border border-line bg-canvas-surface px-2.5 py-1.5 text-ink-primary"
          />
        </div>
      </div>

      {/* Conversion & Velocity Cards */}
      {conversionQuery.isLoading ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          {[
            {
              label: 'Interview Conversion',
              value: `${c?.interviewConversionRate ?? 0}%`,
              sub: `${c?.reachedInterviewCount ?? 0} of ${c?.submittedCount ?? 0} submitted`,
            },
            {
              label: 'Offer Rate',
              value: `${c?.offerRate ?? 0}%`,
              sub: `${c?.reachedOfferCount ?? 0} offers`,
            },
            {
              label: 'Rejection Rate',
              value: `${c?.rejectionRate ?? 0}%`,
              sub: `${c?.rejectedCount ?? 0} rejected`,
            },
            {
              label: 'Avg Days → 1st Interview',
              value: c?.avgDaysToFirstInterview != null ? `${c.avgDaysToFirstInterview}d` : '—',
              sub: 'From application date',
            },
            {
              label: 'Avg Days → Offer',
              value: c?.avgDaysToOffer != null ? `${c.avgDaysToOffer}d` : '—',
              sub: `${c?.savedExcludedCount ?? 0} saved drafts excluded`,
            },
          ].map((stat) => (
            <Card key={stat.label}>
              <CardContent className="p-4">
                <p className="text-xs font-medium text-ink-secondary">{stat.label}</p>
                <p className="mt-1.5 text-2xl font-bold text-ink-primary">{stat.value}</p>
                <p className="mt-0.5 text-[11px] text-ink-secondary">{stat.sub}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Activity + Funnel */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Applications by {granularity === 'week' ? 'Week' : 'Month'}</CardTitle>
              <CardDescription>Applications, interviews, and offers over time</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {activityQuery.isLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : !activityQuery.data?.points.length ? (
              <EmptyState title="No activity data" description="No records fall in the selected filter range." />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={activityQuery.data.points}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" />
                    <XAxis dataKey="period" tick={{ fontSize: 12, fill: 'var(--text-secondary)' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: 'var(--text-secondary)' }} />
                    <Tooltip />
                    <Bar dataKey="applications" name="Applications" fill="#4F46E5" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="interviews" name="Interviews" fill="#D97706" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="offers" name="Offers" fill="#16A34A" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Hiring Funnel</CardTitle>
              <CardDescription>
                Progression across {funnelQuery.data?.submittedDenominator ?? 0} submitted applications
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {funnelQuery.isLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : !funnelQuery.data || funnelQuery.data.submittedDenominator === 0 ? (
              <EmptyState
                title="No submitted applications yet"
                description="Once you move applications past Saved, your stage-by-stage hiring funnel will appear here."
              />
            ) : (
              <div className="space-y-3.5">
                {funnelQuery.data.stages.map((st) => (
                  <div key={st.stage} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-ink-primary">{st.stage}</span>
                      <span className="text-ink-secondary">
                        {st.count} ({st.percentageOfSubmitted}%)
                      </span>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full bg-canvas-subtle">
                      <div
                        className="h-full rounded-full bg-brand-600 transition-all"
                        style={{ width: `${Math.min(100, st.percentageOfSubmitted)}%` }}
                      />
                    </div>
                  </div>
                ))}
                <p className="pt-2 text-xs text-ink-secondary">{funnelQuery.data.methodology}</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Status Distribution, Sources, Work Modes */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Status Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            {!statusQuery.data?.items.length ? (
              <p className="py-8 text-center text-sm text-ink-secondary">No data in range.</p>
            ) : (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    layout="vertical"
                    data={statusQuery.data.items.map((x) => ({
                      label: STATUS_LABELS[x.label as ApplicationStatus] || x.label,
                      count: x.count,
                    }))}
                  >
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                    <YAxis type="category" dataKey="label" width={120} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#4F46E5" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Application Sources</CardTitle>
          </CardHeader>
          <CardContent>
            {!sourcesQuery.data?.sources.length ? (
              <p className="py-8 text-center text-sm text-ink-secondary">No data in range.</p>
            ) : (
              <ul className="space-y-3 text-sm">
                {sourcesQuery.data.sources.map((s) => (
                  <li key={s.label} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-ink-primary">{s.label}</span>
                      <span className="text-ink-secondary">
                        {s.count} ({s.percentage}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-canvas-subtle">
                      <div className="h-full rounded-full bg-sky-500" style={{ width: `${s.percentage}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Work Modes</CardTitle>
          </CardHeader>
          <CardContent>
            {!sourcesQuery.data?.workModes.length ? (
              <p className="py-8 text-center text-sm text-ink-secondary">No data in range.</p>
            ) : (
              <div className="space-y-3">
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={sourcesQuery.data.workModes.map((w) => ({
                          name: formatEnumLabel(w.label),
                          value: w.count,
                        }))}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={40}
                        outerRadius={70}
                      >
                        {sourcesQuery.data.workModes.map((_, idx) => (
                          <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <ul className="space-y-1 text-xs">
                  {sourcesQuery.data.workModes.map((w, idx) => (
                    <li key={w.label} className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-ink-secondary">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                        {formatEnumLabel(w.label)}
                      </span>
                      <span className="font-semibold text-ink-primary">
                        {w.count} ({w.percentage}%)
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Documented Methodology */}
      {c?.definitions && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Info className="h-4 w-4 text-brand-600" />
              <CardTitle>Metric Definitions & Denominators</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-3 text-xs sm:grid-cols-2">
              {Object.entries(c.definitions).map(([k, v]) => (
                <div key={k} className="rounded-lg border border-line bg-canvas p-3">
                  <dt className="font-semibold text-ink-primary">{k}</dt>
                  <dd className="mt-1 text-ink-secondary">{v}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
