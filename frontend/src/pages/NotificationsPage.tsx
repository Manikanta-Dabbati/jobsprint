import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, Mail, Inbox } from 'lucide-react';
import { notificationsApi } from '../services/endpoints';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { EmptyState, ErrorState, Pagination, Skeleton } from '../components/ui/States';
import { useToast } from '../components/ui/Toast';
import { formatDateTimeInZone } from '../utils/format';

export const NotificationsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [tab, setTab] = useState<'inbox' | 'deliveries'>('inbox');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(0);

  const inboxQuery = useQuery({
    queryKey: ['notifications', { unreadOnly, page }],
    queryFn: () => notificationsApi.list({ unreadOnly, page, size: 15 }),
    enabled: tab === 'inbox',
  });

  const deliveriesQuery = useQuery({
    queryKey: ['notifications', 'deliveries', page],
    queryFn: () => notificationsApi.deliveries(page, 20),
    enabled: tab === 'deliveries',
  });

  const markReadMutation = useMutation({
    mutationFn: (id: number) => notificationsApi.markRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      toast({ tone: 'success', title: res.message });
    },
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-ink-primary">Notification Center</h2>
          <p className="text-sm text-ink-secondary">
            In-app reminders and email/in-app delivery history for interviews and follow-ups.
          </p>
        </div>

        {tab === 'inbox' && (
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-2 text-xs font-medium text-ink-secondary">
              <input
                type="checkbox"
                checked={unreadOnly}
                onChange={(e) => {
                  setUnreadOnly(e.target.checked);
                  setPage(0);
                }}
              />
              Unread only
            </label>
            <Button
              size="sm"
              variant="secondary"
              loading={markAllMutation.isPending}
              disabled={!inboxQuery.data?.unreadCount}
              onClick={() => markAllMutation.mutate()}
            >
              <CheckCheck className="h-4 w-4" /> Mark all read
            </Button>
          </div>
        )}
      </div>

      <div className="flex gap-2 border-b border-line pb-3">
        <button
          type="button"
          onClick={() => {
            setTab('inbox');
            setPage(0);
          }}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium ${
            tab === 'inbox' ? 'bg-brand-600 text-white' : 'text-ink-secondary hover:bg-canvas-subtle'
          }`}
        >
          <Inbox className="h-4 w-4" />
          Inbox {inboxQuery.data ? `(${inboxQuery.data.unreadCount} unread)` : ''}
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('deliveries');
            setPage(0);
          }}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium ${
            tab === 'deliveries' ? 'bg-brand-600 text-white' : 'text-ink-secondary hover:bg-canvas-subtle'
          }`}
        >
          <Mail className="h-4 w-4" />
          Delivery History
        </button>
      </div>

      {tab === 'inbox' ? (
        inboxQuery.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : inboxQuery.isError ? (
          <ErrorState onRetry={() => inboxQuery.refetch()} />
        ) : !inboxQuery.data?.items.length ? (
          <EmptyState
            icon={<Bell className="h-6 w-6" />}
            title={unreadOnly ? 'No unread notifications' : 'No notifications yet'}
            description="Scheduled reminders for upcoming interviews and due follow-ups will appear here automatically."
          />
        ) : (
          <Card className="overflow-hidden">
            <div className="divide-y divide-line">
              {inboxQuery.data.items.map((n) => (
                <div
                  key={n.id}
                  className={`flex flex-wrap items-start justify-between gap-4 p-4 sm:p-5 ${
                    n.read ? 'bg-canvas-surface' : 'bg-brand-50/40 dark:bg-indigo-950/20'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {!n.read && <span className="h-2 w-2 rounded-full bg-brand-600" />}
                      <p className="text-sm font-semibold text-ink-primary">{n.title}</p>
                      <Badge tone="neutral">{n.type.replaceAll('_', ' ')}</Badge>
                    </div>
                    <p className="mt-1 text-sm text-ink-secondary">{n.message}</p>
                    <p className="mt-1 text-xs text-ink-secondary">{formatDateTimeInZone(n.createdAt)}</p>
                  </div>
                  {!n.read && (
                    <Button size="sm" variant="secondary" onClick={() => markReadMutation.mutate(n.id)}>
                      Mark read
                    </Button>
                  )}
                </div>
              ))}
            </div>
            <Pagination
              page={inboxQuery.data.page}
              totalPages={inboxQuery.data.totalPages}
              totalElements={inboxQuery.data.totalElements}
              onPageChange={setPage}
            />
          </Card>
        )
      ) : deliveriesQuery.isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : deliveriesQuery.isError ? (
        <ErrorState onRetry={() => deliveriesQuery.refetch()} />
      ) : !deliveriesQuery.data?.items.length ? (
        <EmptyState
          icon={<Mail className="h-6 w-6" />}
          title="No delivery logs yet"
          description="Reminder delivery attempts (in-app and email) are audited here."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-canvas-subtle text-xs font-semibold uppercase text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">Channel</th>
                  <th className="px-4 py-3">Recipient</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Notes</th>
                  <th className="px-4 py-3">Sent At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {deliveriesQuery.data.items.map((d) => (
                  <tr key={d.id}>
                    <td className="px-4 py-3 font-medium text-ink-primary">{d.channel}</td>
                    <td className="px-4 py-3 text-ink-secondary">{d.recipient || '—'}</td>
                    <td className="px-4 py-3">
                      <Badge tone={d.status === 'SENT' ? 'success' : d.status === 'FAILED' ? 'error' : 'neutral'}>
                        {d.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-secondary">{d.errorMessage || '—'}</td>
                    <td className="px-4 py-3 text-xs text-ink-secondary">{formatDateTimeInZone(d.sentAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={deliveriesQuery.data.page}
            totalPages={deliveriesQuery.data.totalPages}
            totalElements={deliveriesQuery.data.totalElements}
            onPageChange={setPage}
          />
        </Card>
      )}
    </div>
  );
};
