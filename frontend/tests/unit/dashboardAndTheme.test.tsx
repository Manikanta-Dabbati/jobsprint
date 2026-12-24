import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '../../src/hooks/useAuth';
import { ThemeProvider } from '../../src/hooks/useTheme';
import { ToastProvider } from '../../src/components/ui/Toast';
import { DashboardPage } from '../../src/pages/DashboardPage';
import { AppLayout } from '../../src/layouts/AppLayout';
import { analyticsApi, authApi, dashboardApi, notificationsApi, profileApi } from '../../src/services/endpoints';

vi.mock('../../src/services/endpoints', async () => {
  const actual = await vi.importActual<typeof import('../../src/services/endpoints')>('../../src/services/endpoints');
  return {
    ...actual,
    authApi: { ...actual.authApi, me: vi.fn(), logout: vi.fn() },
    dashboardApi: {
      summary: vi.fn(),
      recentApplications: vi.fn(),
      upcomingInterviews: vi.fn(),
    },
    analyticsApi: {
      ...actual.analyticsApi,
      activity: vi.fn(),
      statusDistribution: vi.fn(),
    },
    notificationsApi: {
      ...actual.notificationsApi,
      list: vi.fn(),
    },
    profileApi: {
      ...actual.profileApi,
      getPreferences: vi.fn(),
      updatePreferences: vi.fn(),
    },
  };
});

function renderTree(ui: React.ReactNode, initialRoute = '/dashboard') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <MemoryRouter initialEntries={[initialRoute]}>{ui}</MemoryRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

describe('Dashboard states, theme switching, and responsive navigation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    document.documentElement.classList.remove('dark');
    localStorage.clear();
    vi.mocked(authApi.me).mockResolvedValue({
      id: 1,
      email: 'alex@example.test',
      fullName: 'Alex Taylor',
      emailVerified: true,
      hasAvatar: false,
      timeZone: 'UTC',
      createdAt: new Date().toISOString(),
    });
    vi.mocked(notificationsApi.list).mockResolvedValue({
      items: [],
      unreadCount: 2,
      page: 0,
      size: 1,
      totalElements: 2,
      totalPages: 2,
    });
    vi.mocked(profileApi.getPreferences).mockResolvedValue({
      theme: 'SYSTEM',
      emailRemindersEnabled: true,
      inAppRemindersEnabled: true,
      interviewReminderHoursBefore: 24,
      followUpReminderHoursBefore: 24,
      weeklyDigestEnabled: false,
      updatedAt: new Date().toISOString(),
    });
    vi.mocked(profileApi.updatePreferences).mockResolvedValue({
      theme: 'DARK',
      emailRemindersEnabled: true,
      inAppRemindersEnabled: true,
      interviewReminderHoursBefore: 24,
      followUpReminderHoursBefore: 24,
      weeklyDigestEnabled: false,
      updatedAt: new Date().toISOString(),
    });
  });

  it('renders dashboard error state and retries when requested', async () => {
    vi.mocked(dashboardApi.summary).mockRejectedValueOnce(new Error('Database offline'));
    vi.mocked(dashboardApi.recentApplications).mockResolvedValue([]);
    vi.mocked(dashboardApi.upcomingInterviews).mockResolvedValue([]);
    vi.mocked(analyticsApi.activity).mockResolvedValue({ granularity: 'month', points: [] });
    vi.mocked(analyticsApi.statusDistribution).mockResolvedValue({ total: 0, items: [] });

    renderTree(<DashboardPage />);
    expect(await screen.findByText(/could not load dashboard/i)).toBeInTheDocument();

    vi.mocked(dashboardApi.summary).mockResolvedValueOnce({
      totalApplications: 0,
      applicationsSubmitted: 0,
      underReview: 0,
      upcomingInterviews: 0,
      offersReceived: 0,
      rejectedApplications: 0,
      pendingFollowUps: 0,
      overdueFollowUps: 0,
      followUpsDueSoon: [],
      metricDefinitions: { totalApplications: 'All tracked roles' },
    });

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /retry/i }));
    expect(await screen.findByText(/no activity in this range/i)).toBeInTheDocument();
  });

  it('toggles dark theme and opens mobile navigation drawer in AppLayout', async () => {
    const user = userEvent.setup();
    renderTree(
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<div>Home Body</div>} />
        </Route>
      </Routes>
    );

    expect(await screen.findByText('Home Body')).toBeInTheDocument();

    // Theme toggle switches html dark class
    const themeBtn = screen.getByRole('button', { name: /switch to dark theme/i });
    await user.click(themeBtn);
    await waitFor(() => {
      expect(document.documentElement.classList.contains('dark')).toBe(true);
    });

    // Mobile drawer opens and shows navigation
    await user.click(screen.getByRole('button', { name: /open navigation menu/i }));
    expect(screen.getByRole('dialog', { name: /mobile navigation/i })).toBeInTheDocument();
  });
});
