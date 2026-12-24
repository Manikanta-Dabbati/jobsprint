import { apiRequest, buildQueryString } from './apiClient';
import type {
  ActivityResponse,
  AiStatusResponse,
  ApplicationNote,
  ApplicationRequest,
  ApplicationStatus,
  AuthActionResponse,
  AuthUser,
  ConversionResponse,
  DashboardSummary,
  DeliveryHistoryItem,
  DistributionResponse,
  DuplicateCheckResponse,
  FollowUp,
  FunnelResponse,
  Interview,
  InterviewRequest,
  InterviewStatus,
  JobApplication,
  NotificationItem,
  NotificationListResponse,
  PageResponse,
  Priority,
  SourcesResponse,
  StatusHistoryItem,
  UserPreferences,
  UserProfile,
  WorkMode,
} from '../types/api';

export const authApi = {
  me: () => apiRequest<AuthUser>('/auth/me'),
  register: (data: { fullName: string; email: string; password: string; timeZone?: string }) =>
    apiRequest<AuthActionResponse>('/auth/register', { method: 'POST', body: JSON.stringify(data), skipRefresh: true }),
  login: (data: { email: string; password: string }) =>
    apiRequest<AuthActionResponse>('/auth/login', { method: 'POST', body: JSON.stringify(data), skipRefresh: true }),
  logout: () => apiRequest<{ message: string }>('/auth/logout', { method: 'POST', skipRefresh: true }),
  verifyEmail: (token: string) =>
    apiRequest<{ message: string }>('/auth/verify-email', { method: 'POST', body: JSON.stringify({ token }), skipRefresh: true }),
  resendVerification: (email: string) =>
    apiRequest<{ message: string }>('/auth/resend-verification', { method: 'POST', body: JSON.stringify({ email }), skipRefresh: true }),
  forgotPassword: (email: string) =>
    apiRequest<{ message: string }>('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }), skipRefresh: true }),
  resetPassword: (data: { token: string; newPassword: string }) =>
    apiRequest<{ message: string }>('/auth/reset-password', { method: 'POST', body: JSON.stringify(data), skipRefresh: true }),
  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    apiRequest<{ message: string }>('/auth/password', { method: 'PATCH', body: JSON.stringify(data) }),
};

export interface ApplicationFilters {
  q?: string;
  status?: ApplicationStatus | '';
  priority?: Priority | '';
  source?: string;
  workMode?: WorkMode | '';
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  size?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}

export const applicationsApi = {
  list: (filters: ApplicationFilters = {}) =>
    apiRequest<PageResponse<JobApplication>>(`/applications${buildQueryString(filters as Record<string, any>)}`),
  getById: (id: number) => apiRequest<JobApplication>(`/applications/${id}`),
  create: (data: ApplicationRequest) =>
    apiRequest<JobApplication>('/applications', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: number, data: ApplicationRequest) =>
    apiRequest<JobApplication>(`/applications/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  updateStatus: (id: number, data: { status: ApplicationStatus; note?: string; dateApplied?: string }) =>
    apiRequest<JobApplication>(`/applications/${id}/status`, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: (id: number) => apiRequest<void>(`/applications/${id}`, { method: 'DELETE' }),
  history: (id: number) => apiRequest<StatusHistoryItem[]>(`/applications/${id}/history`),
  checkDuplicate: (companyName: string, jobTitle: string, excludeId?: number) =>
    apiRequest<DuplicateCheckResponse>(
      `/applications/check-duplicate${buildQueryString({ companyName, jobTitle, excludeId })}`
    ),
  exportCsv: async (filters: ApplicationFilters = {}): Promise<Blob> => {
    const res = await apiRequest<Response>(
      `/applications/export${buildQueryString(filters as Record<string, any>)}`,
      { rawResponse: true, headers: { Accept: 'text/csv' } }
    );
    return res.blob();
  },
  listNotes: (applicationId: number) => apiRequest<ApplicationNote[]>(`/applications/${applicationId}/notes`),
  createNote: (applicationId: number, data: { title?: string; content: string }) =>
    apiRequest<ApplicationNote>(`/applications/${applicationId}/notes`, { method: 'POST', body: JSON.stringify(data) }),
  updateNote: (noteId: number, data: { title?: string; content: string }) =>
    apiRequest<ApplicationNote>(`/notes/${noteId}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteNote: (noteId: number) => apiRequest<void>(`/notes/${noteId}`, { method: 'DELETE' }),
};

export const interviewsApi = {
  list: (params: { applicationId?: number; status?: InterviewStatus | ''; from?: string; to?: string } = {}) =>
    apiRequest<Interview[]>(`/interviews${buildQueryString(params as Record<string, any>)}`),
  getById: (id: number) => apiRequest<Interview>(`/interviews/${id}`),
  create: (applicationId: number, data: InterviewRequest) =>
    apiRequest<Interview>(`/applications/${applicationId}/interviews`, { method: 'POST', body: JSON.stringify(data) }),
  update: (id: number, data: InterviewRequest) =>
    apiRequest<Interview>(`/interviews/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id: number) => apiRequest<void>(`/interviews/${id}`, { method: 'DELETE' }),
};

export const followUpsApi = {
  list: (params: { view?: string; applicationId?: number } = {}) =>
    apiRequest<FollowUp[]>(`/follow-ups${buildQueryString(params as Record<string, any>)}`),
  create: (applicationId: number, data: { dueAt: string; notes?: string }) =>
    apiRequest<FollowUp>(`/applications/${applicationId}/follow-ups`, { method: 'POST', body: JSON.stringify(data) }),
  update: (id: number, data: { dueAt?: string; notes?: string; completed?: boolean; version?: number }) =>
    apiRequest<FollowUp>(`/follow-ups/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: (id: number) => apiRequest<void>(`/follow-ups/${id}`, { method: 'DELETE' }),
};

export const dashboardApi = {
  summary: (params: { fromDate?: string; toDate?: string } = {}) =>
    apiRequest<DashboardSummary>(`/dashboard/summary${buildQueryString(params)}`),
  recentApplications: (limit = 6) => apiRequest<JobApplication[]>(`/dashboard/recent-applications?limit=${limit}`),
  upcomingInterviews: (limit = 5) => apiRequest<Interview[]>(`/dashboard/upcoming-interviews?limit=${limit}`),
};

export const analyticsApi = {
  activity: (params: { granularity?: 'month' | 'week'; fromDate?: string; toDate?: string; source?: string } = {}) =>
    apiRequest<ActivityResponse>(`/analytics/activity${buildQueryString(params)}`),
  statusDistribution: (params: { fromDate?: string; toDate?: string; source?: string } = {}) =>
    apiRequest<DistributionResponse>(`/analytics/status-distribution${buildQueryString(params)}`),
  sources: (params: { fromDate?: string; toDate?: string; source?: string } = {}) =>
    apiRequest<SourcesResponse>(`/analytics/sources${buildQueryString(params)}`),
  funnel: (params: { fromDate?: string; toDate?: string; source?: string } = {}) =>
    apiRequest<FunnelResponse>(`/analytics/funnel${buildQueryString(params)}`),
  conversion: (params: { fromDate?: string; toDate?: string; source?: string } = {}) =>
    apiRequest<ConversionResponse>(`/analytics/conversion${buildQueryString(params)}`),
};

export const notificationsApi = {
  list: (params: { unreadOnly?: boolean; page?: number; size?: number } = {}) =>
    apiRequest<NotificationListResponse>(`/notifications${buildQueryString(params)}`),
  markRead: (id: number) => apiRequest<NotificationItem>(`/notifications/${id}/read`, { method: 'PATCH' }),
  markAllRead: () => apiRequest<{ message: string }>('/notifications/read-all', { method: 'POST' }),
  deliveries: (page = 0, size = 20) =>
    apiRequest<PageResponse<DeliveryHistoryItem>>(`/notifications/deliveries${buildQueryString({ page, size })}`),
};

export const profileApi = {
  get: () => apiRequest<UserProfile>('/users/me'),
  update: (data: {
    fullName: string;
    targetRoles: string[];
    skills: string[];
    preferredLocations: string[];
    preferredWorkModes: WorkMode[];
    expectedSalary: number | null;
    expectedSalaryCurrency: string;
    timeZone: string;
    version?: number;
  }) => apiRequest<UserProfile>('/users/me', { method: 'PATCH', body: JSON.stringify(data) }),
  uploadAvatar: (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return apiRequest<UserProfile>('/users/me/avatar', { method: 'POST', body: fd });
  },
  removeAvatar: () => apiRequest<UserProfile>('/users/me/avatar', { method: 'DELETE' }),
  getPreferences: () => apiRequest<UserPreferences>('/users/me/preferences'),
  updatePreferences: (data: Omit<UserPreferences, 'updatedAt'>) =>
    apiRequest<UserPreferences>('/users/me/preferences', { method: 'PUT', body: JSON.stringify(data) }),
  deleteAccount: (data: { password: string; confirmation: string }) =>
    apiRequest<{ message: string }>('/users/me', { method: 'DELETE', body: JSON.stringify(data) }),
};

export const aiApi = {
  status: () => apiRequest<AiStatusResponse>('/ai/status', { skipRefresh: true }),
};
