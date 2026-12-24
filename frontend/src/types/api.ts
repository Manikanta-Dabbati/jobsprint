export type ApplicationStatus =
  | 'SAVED'
  | 'APPLIED'
  | 'UNDER_REVIEW'
  | 'SHORTLISTED'
  | 'INTERVIEW_SCHEDULED'
  | 'INTERVIEW_COMPLETED'
  | 'OFFER_RECEIVED'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'WITHDRAWN';

export const APPLICATION_STATUSES: ApplicationStatus[] = [
  'SAVED',
  'APPLIED',
  'UNDER_REVIEW',
  'SHORTLISTED',
  'INTERVIEW_SCHEDULED',
  'INTERVIEW_COMPLETED',
  'OFFER_RECEIVED',
  'ACCEPTED',
  'REJECTED',
  'WITHDRAWN',
];

export const STATUS_LABELS: Record<ApplicationStatus, string> = {
  SAVED: 'Saved',
  APPLIED: 'Applied',
  UNDER_REVIEW: 'Under Review',
  SHORTLISTED: 'Shortlisted',
  INTERVIEW_SCHEDULED: 'Interview Scheduled',
  INTERVIEW_COMPLETED: 'Interview Completed',
  OFFER_RECEIVED: 'Offer Received',
  ACCEPTED: 'Accepted',
  REJECTED: 'Rejected',
  WITHDRAWN: 'Withdrawn',
};

export type WorkMode = 'REMOTE' | 'HYBRID' | 'ON_SITE';
export type EmploymentType = 'FULL_TIME' | 'PART_TIME' | 'INTERNSHIP' | 'CONTRACT' | 'FREELANCE';
export type PayPeriod = 'ANNUAL' | 'MONTHLY' | 'HOURLY' | 'WEEKLY' | 'DAILY';
export type Priority = 'HIGH' | 'MEDIUM' | 'LOW';
export type InterviewType =
  | 'SCREENING'
  | 'TECHNICAL'
  | 'SYSTEM_DESIGN'
  | 'BEHAVIORAL'
  | 'MANAGERIAL'
  | 'HR'
  | 'ONSITE'
  | 'CASE_STUDY'
  | 'FINAL'
  | 'OTHER';
export type InterviewMode = 'ONLINE' | 'IN_PERSON' | 'PHONE';
export type InterviewStatus = 'SCHEDULED' | 'COMPLETED' | 'RESCHEDULED' | 'CANCELLED';
export type ThemePreference = 'LIGHT' | 'DARK' | 'SYSTEM';

export interface ApiErrorBody {
  timestamp: string;
  status: number;
  code: string;
  message: string;
  requestId?: string;
  fieldErrors?: Record<string, string>;
}

export interface PageResponse<T> {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  emailVerified: boolean;
  hasAvatar: boolean;
  avatarUrl?: string | null;
  timeZone: string;
  createdAt: string;
}

export interface AuthActionResponse {
  message: string;
  user: AuthUser;
}

export interface JobApplication {
  id: number;
  companyName: string;
  jobTitle: string;
  jobLocation: string | null;
  workMode: WorkMode;
  employmentType: EmploymentType;
  experienceRequired: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string;
  payPeriod: PayPeriod;
  applicationSource: string | null;
  jobPostingUrl: string | null;
  dateSaved: string;
  dateApplied: string | null;
  status: ApplicationStatus;
  priority: Priority;
  jobDescription: string | null;
  requiredSkills: string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  potentialDuplicate: boolean;
}

export interface ApplicationRequest {
  companyName: string;
  jobTitle: string;
  jobLocation?: string | null;
  workMode?: WorkMode;
  employmentType?: EmploymentType;
  experienceRequired?: string | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
  salaryCurrency?: string;
  payPeriod?: PayPeriod;
  applicationSource?: string | null;
  jobPostingUrl?: string | null;
  dateSaved?: string | null;
  dateApplied?: string | null;
  status?: ApplicationStatus;
  priority?: Priority;
  jobDescription?: string | null;
  requiredSkills?: string[];
  version?: number;
}

export interface DuplicateCheckResponse {
  hasPotentialDuplicate: boolean;
  matches: Array<{
    id: number;
    companyName: string;
    jobTitle: string;
    status: ApplicationStatus;
    dateSaved: string;
  }>;
}

export interface StatusHistoryItem {
  id: number;
  applicationId: number;
  fromStatus: ApplicationStatus | null;
  toStatus: ApplicationStatus;
  note: string | null;
  changedAt: string;
}

export interface ApplicationNote {
  id: number;
  applicationId: number;
  title: string | null;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChecklistItem {
  id?: number;
  label: string;
  completed: boolean;
  sortOrder?: number;
}

export interface Interview {
  id: number;
  applicationId: number;
  companyName: string;
  jobTitle: string;
  roundName: string;
  roundNumber: number;
  interviewType: InterviewType;
  scheduledAt: string;
  timeZone: string;
  mode: InterviewMode;
  meetingUrlOrLocation: string | null;
  interviewerName: string | null;
  preparationNotes: string | null;
  outcome: string | null;
  status: InterviewStatus;
  checklistItems: ChecklistItem[];
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface InterviewRequest {
  roundName: string;
  roundNumber?: number;
  interviewType?: InterviewType;
  scheduledAt: string;
  timeZone: string;
  mode?: InterviewMode;
  meetingUrlOrLocation?: string | null;
  interviewerName?: string | null;
  preparationNotes?: string | null;
  outcome?: string | null;
  status?: InterviewStatus;
  checklistItems?: Array<{ label: string; completed: boolean }>;
  version?: number;
}

export interface FollowUp {
  id: number;
  applicationId: number;
  companyName: string;
  jobTitle: string;
  dueAt: string;
  notes: string | null;
  completed: boolean;
  completedAt: string | null;
  overdue: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationItem {
  id: number;
  type: 'FOLLOW_UP_REMINDER' | 'INTERVIEW_REMINDER' | 'SYSTEM';
  title: string;
  message: string;
  relatedEntityType: string | null;
  relatedEntityId: number | null;
  read: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationListResponse {
  items: NotificationItem[];
  unreadCount: number;
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface DeliveryHistoryItem {
  id: number;
  notificationId: number | null;
  channel: 'IN_APP' | 'EMAIL';
  recipient: string | null;
  status: 'SENT' | 'SKIPPED' | 'FAILED';
  errorMessage: string | null;
  sentAt: string;
}

export interface DashboardSummary {
  totalApplications: number;
  applicationsSubmitted: number;
  underReview: number;
  upcomingInterviews: number;
  offersReceived: number;
  rejectedApplications: number;
  pendingFollowUps: number;
  overdueFollowUps: number;
  followUpsDueSoon: FollowUp[];
  metricDefinitions: Record<string, string>;
}

export interface ActivityResponse {
  granularity: 'month' | 'week';
  points: Array<{ period: string; applications: number; interviews: number; offers: number }>;
}

export interface LabelCount {
  label: string;
  count: number;
  percentage: number;
}

export interface DistributionResponse {
  total: number;
  items: LabelCount[];
}

export interface SourcesResponse {
  total: number;
  sources: LabelCount[];
  workModes: LabelCount[];
}

export interface FunnelResponse {
  submittedDenominator: number;
  stages: Array<{ stage: string; count: number; percentageOfSubmitted: number }>;
  methodology: string;
}

export interface ConversionResponse {
  totalTracked: number;
  submittedCount: number;
  savedExcludedCount: number;
  withdrawnCount: number;
  reachedInterviewCount: number;
  reachedOfferCount: number;
  rejectedCount: number;
  interviewConversionRate: number;
  offerRate: number;
  rejectionRate: number;
  avgDaysToFirstInterview: number | null;
  avgDaysToOffer: number | null;
  definitions: Record<string, string>;
}

export interface UserProfile {
  id: number;
  email: string;
  fullName: string;
  emailVerified: boolean;
  hasAvatar: boolean;
  avatarUrl: string | null;
  targetRoles: string[];
  skills: string[];
  preferredLocations: string[];
  preferredWorkModes: WorkMode[];
  expectedSalary: number | null;
  expectedSalaryCurrency: string;
  timeZone: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface UserPreferences {
  theme: ThemePreference;
  emailRemindersEnabled: boolean;
  inAppRemindersEnabled: boolean;
  interviewReminderHoursBefore: number;
  followUpReminderHoursBefore: number;
  weeklyDigestEnabled: boolean;
  updatedAt: string;
}

export interface AiStatusResponse {
  enabled: boolean;
  configured: boolean;
  provider: string;
  notice: string;
}
