import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle } from 'lucide-react';
import { applicationsApi } from '../../services/endpoints';
import { ApiClientError } from '../../services/apiClient';
import {
  APPLICATION_STATUSES,
  STATUS_LABELS,
  type ApplicationRequest,
  type DuplicateCheckResponse,
  type JobApplication,
} from '../../types/api';
import { Dialog } from '../../components/ui/Dialog';
import { Button } from '../../components/ui/Button';
import { Input, Select, Textarea } from '../../components/ui/Input';
import { useToast } from '../../components/ui/Toast';

const schema = z
  .object({
    companyName: z.string().trim().min(1, 'Company name is required').max(160),
    jobTitle: z.string().trim().min(1, 'Job title is required').max(160),
    jobLocation: z.string().max(160).optional(),
    workMode: z.enum(['REMOTE', 'HYBRID', 'ON_SITE']),
    employmentType: z.enum(['FULL_TIME', 'PART_TIME', 'INTERNSHIP', 'CONTRACT', 'FREELANCE']),
    experienceRequired: z.string().max(80).optional(),
    salaryMin: z.string().optional(),
    salaryMax: z.string().optional(),
    salaryCurrency: z.string().regex(/^[A-Z]{3}$/, 'Use a 3-letter code (e.g. USD)'),
    payPeriod: z.enum(['ANNUAL', 'MONTHLY', 'HOURLY', 'WEEKLY', 'DAILY']),
    applicationSource: z.string().max(100).optional(),
    jobPostingUrl: z
      .string()
      .optional()
      .refine((v) => !v || /^https?:\/\/.+/i.test(v.trim()), 'Must be a valid http(s) URL'),
    dateSaved: z.string().optional(),
    dateApplied: z.string().optional(),
    status: z.enum([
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
    ]),
    priority: z.enum(['HIGH', 'MEDIUM', 'LOW']),
    requiredSkillsText: z.string().optional(),
    jobDescription: z.string().max(20000).optional(),
  })
  .refine(
    (d) => {
      const min = d.salaryMin ? Number(d.salaryMin) : null;
      const max = d.salaryMax ? Number(d.salaryMax) : null;
      if (min != null && max != null && !Number.isNaN(min) && !Number.isNaN(max)) {
        return min <= max;
      }
      return true;
    },
    { message: 'Minimum salary cannot exceed maximum salary', path: ['salaryMax'] }
  );

type FormValues = z.infer<typeof schema>;

interface Props {
  open: boolean;
  onClose: () => void;
  editing?: JobApplication | null;
  onSaved?: (app: JobApplication) => void;
}

export const ApplicationFormDialog: React.FC<Props> = ({ open, onClose, editing, onSaved }) => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [duplicateInfo, setDuplicateInfo] = useState<DuplicateCheckResponse | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      companyName: '',
      jobTitle: '',
      jobLocation: '',
      workMode: 'REMOTE',
      employmentType: 'FULL_TIME',
      experienceRequired: '',
      salaryMin: '',
      salaryMax: '',
      salaryCurrency: 'USD',
      payPeriod: 'ANNUAL',
      applicationSource: '',
      jobPostingUrl: '',
      dateSaved: today,
      dateApplied: '',
      status: 'APPLIED',
      priority: 'MEDIUM',
      requiredSkillsText: '',
      jobDescription: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    setDuplicateInfo(null);
    if (editing) {
      reset({
        companyName: editing.companyName,
        jobTitle: editing.jobTitle,
        jobLocation: editing.jobLocation || '',
        workMode: editing.workMode,
        employmentType: editing.employmentType,
        experienceRequired: editing.experienceRequired || '',
        salaryMin: editing.salaryMin != null ? String(editing.salaryMin) : '',
        salaryMax: editing.salaryMax != null ? String(editing.salaryMax) : '',
        salaryCurrency: editing.salaryCurrency || 'USD',
        payPeriod: editing.payPeriod || 'ANNUAL',
        applicationSource: editing.applicationSource || '',
        jobPostingUrl: editing.jobPostingUrl || '',
        dateSaved: editing.dateSaved || today,
        dateApplied: editing.dateApplied || '',
        status: editing.status,
        priority: editing.priority,
        requiredSkillsText: editing.requiredSkills.join(', '),
        jobDescription: editing.jobDescription || '',
      });
    } else {
      reset({
        companyName: '',
        jobTitle: '',
        jobLocation: '',
        workMode: 'REMOTE',
        employmentType: 'FULL_TIME',
        experienceRequired: '',
        salaryMin: '',
        salaryMax: '',
        salaryCurrency: 'USD',
        payPeriod: 'ANNUAL',
        applicationSource: '',
        jobPostingUrl: '',
        dateSaved: today,
        dateApplied: today,
        status: 'APPLIED',
        priority: 'MEDIUM',
        requiredSkillsText: '',
        jobDescription: '',
      });
    }
  }, [open, editing, reset, today]);

  const watchCompany = watch('companyName');
  const watchTitle = watch('jobTitle');

  useEffect(() => {
    if (!open || !watchCompany?.trim() || !watchTitle?.trim()) {
      setDuplicateInfo(null);
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        const res = await applicationsApi.checkDuplicate(watchCompany.trim(), watchTitle.trim(), editing?.id);
        setDuplicateInfo(res.hasPotentialDuplicate ? res : null);
      } catch {
        setDuplicateInfo(null);
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [open, watchCompany, watchTitle, editing?.id]);

  const mutation = useMutation({
    mutationFn: (payload: ApplicationRequest) =>
      editing ? applicationsApi.update(editing.id, payload) : applicationsApi.create(payload),
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['applications'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      toast({
        tone: 'success',
        title: editing ? 'Application updated' : 'Application added',
        description: `${saved.jobTitle} at ${saved.companyName}`,
      });
      onSaved?.(saved);
      onClose();
    },
    onError: (err) => {
      setServerError(err instanceof ApiClientError ? err.message : 'Unable to save application.');
    },
  });

  const onSubmit = (values: FormValues) => {
    setServerError(null);
    const skills = (values.requiredSkillsText || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload: ApplicationRequest = {
      companyName: values.companyName.trim(),
      jobTitle: values.jobTitle.trim(),
      jobLocation: values.jobLocation?.trim() || null,
      workMode: values.workMode,
      employmentType: values.employmentType,
      experienceRequired: values.experienceRequired?.trim() || null,
      salaryMin: values.salaryMin ? Number(values.salaryMin) : null,
      salaryMax: values.salaryMax ? Number(values.salaryMax) : null,
      salaryCurrency: values.salaryCurrency.toUpperCase(),
      payPeriod: values.payPeriod,
      applicationSource: values.applicationSource?.trim() || null,
      jobPostingUrl: values.jobPostingUrl?.trim() || null,
      dateSaved: values.dateSaved || null,
      dateApplied: values.dateApplied || null,
      status: values.status,
      priority: values.priority,
      requiredSkills: skills,
      jobDescription: values.jobDescription?.trim() || null,
      version: editing?.version,
    };

    mutation.mutate(payload);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={editing ? 'Edit Application' : 'Add Job Application'}
      description="Track role details, compensation, skills, and application timeline."
      size="lg"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
            {serverError}
          </div>
        )}

        {duplicateInfo?.hasPotentialDuplicate && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-status-warning" />
            <div>
              <p className="font-medium">Potential duplicate detected</p>
              <p className="text-xs">
                You already track {duplicateInfo.matches.length} application(s) for &ldquo;{duplicateInfo.matches[0].jobTitle}&rdquo; at{' '}
                {duplicateInfo.matches[0].companyName} ({STATUS_LABELS[duplicateInfo.matches[0].status]}). You can still save if this is a distinct requisition.
              </p>
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Company name" required error={errors.companyName?.message} {...register('companyName')} />
          <Input label="Job title" required error={errors.jobTitle?.message} {...register('jobTitle')} />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Select label="Status" error={errors.status?.message} {...register('status')}>
            {APPLICATION_STATUSES.map((st) => (
              <option key={st} value={st}>
                {STATUS_LABELS[st]}
              </option>
            ))}
          </Select>
          <Select label="Priority" error={errors.priority?.message} {...register('priority')}>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </Select>
          <Select label="Work mode" error={errors.workMode?.message} {...register('workMode')}>
            <option value="REMOTE">Remote</option>
            <option value="HYBRID">Hybrid</option>
            <option value="ON_SITE">On-site</option>
          </Select>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Input label="Location" placeholder="e.g. New York, NY" error={errors.jobLocation?.message} {...register('jobLocation')} />
          <Select label="Employment type" error={errors.employmentType?.message} {...register('employmentType')}>
            <option value="FULL_TIME">Full-time</option>
            <option value="PART_TIME">Part-time</option>
            <option value="INTERNSHIP">Internship</option>
            <option value="CONTRACT">Contract</option>
            <option value="FREELANCE">Freelance</option>
          </Select>
          <Input label="Experience required" placeholder="e.g. 3-5 years" error={errors.experienceRequired?.message} {...register('experienceRequired')} />
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <Input label="Salary min" type="number" min="0" step="100" error={errors.salaryMin?.message} {...register('salaryMin')} />
          <Input label="Salary max" type="number" min="0" step="100" error={errors.salaryMax?.message} {...register('salaryMax')} />
          <Input label="Currency" placeholder="USD" maxLength={3} error={errors.salaryCurrency?.message} {...register('salaryCurrency')} />
          <Select label="Pay period" error={errors.payPeriod?.message} {...register('payPeriod')}>
            <option value="ANNUAL">Annual</option>
            <option value="MONTHLY">Monthly</option>
            <option value="HOURLY">Hourly</option>
            <option value="WEEKLY">Weekly</option>
            <option value="DAILY">Daily</option>
          </Select>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Input label="Application source" placeholder="LinkedIn, Referral, Career Page..." error={errors.applicationSource?.message} {...register('applicationSource')} />
          <Input label="Date saved" type="date" error={errors.dateSaved?.message} {...register('dateSaved')} />
          <Input label="Date applied" type="date" error={errors.dateApplied?.message} {...register('dateApplied')} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Job posting URL" type="url" placeholder="https://..." error={errors.jobPostingUrl?.message} {...register('jobPostingUrl')} />
          <Input
            label="Required skills"
            placeholder="Java, React, TypeScript, MySQL"
            helperText="Comma-separated list of key skills"
            error={errors.requiredSkillsText?.message}
            {...register('requiredSkillsText')}
          />
        </div>

        <Textarea
          label="Job description"
          rows={4}
          placeholder="Paste key responsibilities, tech stack, or team context..."
          error={errors.jobDescription?.message}
          {...register('jobDescription')}
        />

        <div className="flex justify-end gap-3 border-t border-line pt-4">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            {editing ? 'Save changes' : 'Add application'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
};
