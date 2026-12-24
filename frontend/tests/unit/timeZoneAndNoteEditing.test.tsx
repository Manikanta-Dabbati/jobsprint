import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '../../src/hooks/useTheme';
import { ToastProvider } from '../../src/components/ui/Toast';
import { ApplicationDetailPage } from '../../src/pages/ApplicationDetailPage';
import { applicationsApi, followUpsApi, interviewsApi } from '../../src/services/endpoints';
import { formatDateTimeInputInZone, zonedDateTimeInputToUtcIso } from '../../src/utils/format';

vi.mock('../../src/services/endpoints', async () => {
  const actual = await vi.importActual<typeof import('../../src/services/endpoints')>('../../src/services/endpoints');
  return {
    ...actual,
    applicationsApi: {
      ...actual.applicationsApi,
      getById: vi.fn(),
      history: vi.fn(),
      listNotes: vi.fn(),
      updateNote: vi.fn(),
    },
    interviewsApi: {
      ...actual.interviewsApi,
      list: vi.fn(),
    },
    followUpsApi: {
      ...actual.followUpsApi,
      list: vi.fn(),
    },
  };
});

describe('Interview time-zone conversion helpers', () => {
  it('converts wall-clock input in America/New_York (EST & EDT) and Asia/Kolkata accurately to/from UTC', () => {
    // Winter EST (UTC-5): 2026-12-26 14:00 EST === 2026-12-26T19:00:00.000Z
    expect(zonedDateTimeInputToUtcIso('2026-12-26T14:00', 'America/New_York')).toBe('2026-12-26T19:00:00.000Z');
    expect(formatDateTimeInputInZone('2026-12-26T19:00:00.000Z', 'America/New_York')).toBe('2026-12-26T14:00');

    // Summer EDT (UTC-4): 2026-07-15 10:30 EDT === 2026-07-15T14:30:00.000Z
    expect(zonedDateTimeInputToUtcIso('2026-07-15T10:30', 'America/New_York')).toBe('2026-07-15T14:30:00.000Z');
    expect(formatDateTimeInputInZone('2026-07-15T14:30:00.000Z', 'America/New_York')).toBe('2026-07-15T10:30');

    // Half-hour offset Asia/Kolkata (UTC+5:30): 2026-12-26 15:30 IST === 2026-12-26T10:00:00.000Z
    expect(zonedDateTimeInputToUtcIso('2026-12-26T15:30', 'Asia/Kolkata')).toBe('2026-12-26T10:00:00.000Z');
    expect(formatDateTimeInputInZone('2026-12-26T10:00:00.000Z', 'Asia/Kolkata')).toBe('2026-12-26T15:30');
  });
});

describe('ApplicationDetailPage note editing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(applicationsApi.getById).mockResolvedValue({
      id: 42,
      companyName: 'Helios FinTech',
      jobTitle: 'Staff Engineer',
      jobLocation: 'New York, NY',
      workMode: 'HYBRID',
      employmentType: 'FULL_TIME',
      experienceRequired: '7+ years',
      salaryMin: 180000,
      salaryMax: 210000,
      salaryCurrency: 'USD',
      payPeriod: 'ANNUAL',
      applicationSource: 'Referral',
      jobPostingUrl: 'https://careers.example.test/helios',
      dateSaved: '2026-12-01',
      dateApplied: '2026-12-02',
      status: 'INTERVIEW_SCHEDULED',
      priority: 'HIGH',
      jobDescription: 'Lead payment systems architecture',
      requiredSkills: ['Java', 'MySQL'],
      version: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      potentialDuplicate: false,
    });
    vi.mocked(applicationsApi.history).mockResolvedValue([]);
    vi.mocked(interviewsApi.list).mockResolvedValue([]);
    vi.mocked(followUpsApi.list).mockResolvedValue([]);
    vi.mocked(applicationsApi.listNotes).mockResolvedValue([
      {
        id: 7,
        applicationId: 42,
        title: 'Recruiter Call',
        content: 'Initial comp discussion',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ]);
    vi.mocked(applicationsApi.updateNote).mockResolvedValue({
      id: 7,
      applicationId: 42,
      title: 'Recruiter Call (Updated)',
      content: 'Confirmed 4 rounds + equity details',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  });

  it('allows editing an existing application note inline and calls updateNote API', async () => {
    const user = userEvent.setup();
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={qc}>
        <ThemeProvider>
          <ToastProvider>
            <MemoryRouter initialEntries={['/applications/42']}>
              <Routes>
                <Route path="/applications/:id" element={<ApplicationDetailPage />} />
              </Routes>
            </MemoryRouter>
          </ToastProvider>
        </ThemeProvider>
      </QueryClientProvider>
    );

    expect(await screen.findByText('Initial comp discussion')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /edit note/i }));
    const titleInput = screen.getByLabelText(/edit note title/i);
    const contentInput = screen.getByLabelText(/edit note content/i);
    await user.clear(titleInput);
    await user.type(titleInput, 'Recruiter Call (Updated)');
    await user.clear(contentInput);
    await user.type(contentInput, 'Confirmed 4 rounds + equity details');
    await user.click(screen.getByRole('button', { name: /save note/i }));

    await waitFor(() => {
      expect(applicationsApi.updateNote).toHaveBeenCalledWith(7, {
        title: 'Recruiter Call (Updated)',
        content: 'Confirmed 4 rounds + equity details',
      });
    });
  });
});
