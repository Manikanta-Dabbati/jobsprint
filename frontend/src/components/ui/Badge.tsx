import React from 'react';
import { ApplicationStatus, InterviewStatus, Priority, STATUS_LABELS } from '../../types/api';

type BadgeTone = 'neutral' | 'brand' | 'info' | 'success' | 'warning' | 'error';

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  brand: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300',
  info: 'bg-sky-50 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300',
  success: 'bg-green-50 text-green-700 dark:bg-green-950/70 dark:text-green-300',
  warning: 'bg-amber-50 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300',
  error: 'bg-red-50 text-red-700 dark:bg-red-950/70 dark:text-red-300',
};

export const Badge: React.FC<{ tone?: BadgeTone; className?: string; children: React.ReactNode }> = ({
  tone = 'neutral',
  className = '',
  children,
}) => (
  <span
    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${TONE_CLASSES[tone]} ${className}`}
  >
    {children}
  </span>
);

const APP_STATUS_TONE: Record<ApplicationStatus, BadgeTone> = {
  SAVED: 'neutral',
  APPLIED: 'info',
  UNDER_REVIEW: 'brand',
  SHORTLISTED: 'brand',
  INTERVIEW_SCHEDULED: 'warning',
  INTERVIEW_COMPLETED: 'info',
  OFFER_RECEIVED: 'success',
  ACCEPTED: 'success',
  REJECTED: 'error',
  WITHDRAWN: 'neutral',
};

export const ApplicationStatusBadge: React.FC<{ status: ApplicationStatus }> = ({ status }) => (
  <Badge tone={APP_STATUS_TONE[status]}>{STATUS_LABELS[status]}</Badge>
);

export const PriorityBadge: React.FC<{ priority: Priority }> = ({ priority }) => {
  const tone: BadgeTone = priority === 'HIGH' ? 'error' : priority === 'MEDIUM' ? 'warning' : 'neutral';
  const label = priority.charAt(0) + priority.slice(1).toLowerCase();
  return <Badge tone={tone}>{label}</Badge>;
};

export const InterviewStatusBadge: React.FC<{ status: InterviewStatus }> = ({ status }) => {
  const tone: BadgeTone =
    status === 'COMPLETED'
      ? 'success'
      : status === 'CANCELLED'
        ? 'error'
        : status === 'RESCHEDULED'
          ? 'warning'
          : 'brand';
  const label = status.charAt(0) + status.slice(1).toLowerCase();
  return <Badge tone={tone}>{label}</Badge>;
};
