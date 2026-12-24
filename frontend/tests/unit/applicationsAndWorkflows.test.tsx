import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '../../src/hooks/useTheme';
import { ToastProvider } from '../../src/components/ui/Toast';
import { ApplicationsPage } from '../../src/pages/ApplicationsPage';
import { FollowUpsPage } from '../../src/pages/FollowUpsPage';
import { applicationsApi, followUpsApi } from '../../src/services/endpoints';
import type { FollowUp, JobApplication } from '../../src/types/api';

vi.mock('../../src/services/endpoints', async () => {
  const actual = await vi.importActual<typeof import('../../src/services/endpoints')>('../../src/services/endpoints');
  return {
    ...actual,
    applicationsApi: {
      ...actual.applicationsApi,
      list: vi.fn(),
      create: vi.fn(),
      delete: vi.fn(),
      updateStatus: vi.fn(),
      checkDuplicate: vi.fn(),
    },
    followUpsApi: {
      ...actual.followUpsApi,
      list: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  };
});

const sampleApp: JobApplication = {
  id: 10,
  companyName: 'Northstar Cloud',
  jobTitle: 'Senior Engineer',
  jobLocation: 'Remote',
  workMode: 'REMOTE',
  employmentType: 'FULL_TIME',
  experienceRequired: '5+ years',
  salaryMin: 150000,
  salaryMax: 180000,
  salaryCurrency: 'USD',
  payPeriod: 'ANNUAL',
  applicationSource: 'LinkedIn',
  jobPostingUrl: 'https://jobs.example.test/1',
  dateSaved: '2026-12-01',
  dateApplied: '2026-12-02',
  status: 'APPLIED',
  priority: 'HIGH',
  jobDescription: 'Build distributed systems',
  requiredSkills: ['Java', 'React'],
  version: 0,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  potentialDuplicate: false,
};

function renderPage(ui: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ThemeProvider>
        <ToastProvider>
          <MemoryRouter>{ui}</MemoryRouter>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

describe('Applications and Follow-ups workflows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(applicationsApi.checkDuplicate).mockResolvedValue({ hasPotentialDuplicate: false, matches: [] });
  });

  it('lists applications, supports searching, creating, and confirming deletion', async () => {
    const user = userEvent.setup();
    vi.mocked(applicationsApi.list).mockResolvedValue({
      items: [sampleApp],
      page: 0,
      size: 15,
      totalElements: 1,
      totalPages: 1,
      hasNext: false,
      hasPrevious: false,
    });
    vi.mocked(applicationsApi.create).mockResolvedValue({ ...sampleApp, id: 11, companyName: 'Acme Labs' });
    vi.mocked(applicationsApi.delete).mockResolvedValue(undefined);

    renderPage(<ApplicationsPage />);
    expect(await screen.findByText('Senior Engineer')).toBeInTheDocument();

    // Search triggers server query
    await user.type(screen.getByLabelText(/search applications/i), 'Northstar');
    await waitFor(() => {
      expect(applicationsApi.list).toHaveBeenCalledWith(expect.objectContaining({ q: 'Northstar' }));
    });

    // Create application modal validates and submits
    await user.click(screen.getByRole('button', { name: /add application/i }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText(/company name/i), 'Acme Labs');
    await user.type(within(dialog).getByLabelText(/job title/i), 'Backend Developer');
    await user.click(within(dialog).getByRole('button', { name: /^add application$/i }));

    await waitFor(() => {
      expect(applicationsApi.create).toHaveBeenCalledWith(
        expect.objectContaining({ companyName: 'Acme Labs', jobTitle: 'Backend Developer' })
      );
    });

    // Confirm deletion dialog works
    await user.click(screen.getByRole('button', { name: /delete northstar cloud/i }));
    expect(await screen.findByText(/delete application\?/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /delete application/i }));

    await waitFor(() => {
      expect(applicationsApi.delete).toHaveBeenCalledWith(10);
    });
  });

  it('lists and completes follow-ups', async () => {
    const user = userEvent.setup();
    const fu: FollowUp = {
      id: 5,
      applicationId: 10,
      companyName: 'Northstar Cloud',
      jobTitle: 'Senior Engineer',
      dueAt: new Date(Date.now() + 3600_000).toISOString(),
      notes: 'Send follow-up email to recruiter',
      completed: false,
      completedAt: null,
      overdue: false,
      version: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    vi.mocked(followUpsApi.list).mockResolvedValue([fu]);
    vi.mocked(applicationsApi.list).mockResolvedValue({
      items: [sampleApp],
      page: 0,
      size: 100,
      totalElements: 1,
      totalPages: 1,
      hasNext: false,
      hasPrevious: false,
    });
    vi.mocked(followUpsApi.update).mockResolvedValue({ ...fu, completed: true, completedAt: new Date().toISOString() });

    renderPage(<FollowUpsPage />);
    expect(await screen.findByText(/send follow-up email to recruiter/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^complete$/i }));
    await waitFor(() => {
      expect(followUpsApi.update).toHaveBeenCalledWith(5, expect.objectContaining({ completed: true }));
    });
  });
});
