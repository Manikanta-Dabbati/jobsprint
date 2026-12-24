import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Mail } from 'lucide-react';
import { authApi } from '../services/endpoints';
import { ApiClientError } from '../services/apiClient';
import { useAuth } from '../hooks/useAuth';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Card, CardContent } from '../components/ui/Card';

const AuthShell: React.FC<{ title: string; subtitle: string; children: React.ReactNode }> = ({
  title,
  subtitle,
  children,
}) => (
  <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-12">
    <Link to="/" className="mb-6 flex items-center gap-2.5">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-sm font-bold text-white shadow-sm">
        JS
      </div>
      <span className="text-xl font-bold tracking-tight text-ink-primary">JobSprint</span>
    </Link>
    <Card className="w-full max-w-md">
      <CardContent className="p-6 sm:p-8">
        <div className="mb-6 text-center">
          <h1 className="text-xl font-bold text-ink-primary">{title}</h1>
          <p className="mt-1 text-sm text-ink-secondary">{subtitle}</p>
        </div>
        {children}
      </CardContent>
    </Card>
  </div>
);

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const LoginPage: React.FC = () => {
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginSchema>>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values: z.infer<typeof loginSchema>) => {
    setServerError(null);
    try {
      const res = await authApi.login(values);
      setUser(res.user);
      const from = (location.state as { from?: string } | null)?.from || '/dashboard';
      navigate(from, { replace: true });
    } catch (err) {
      setServerError(err instanceof ApiClientError ? err.message : 'Unable to sign in right now.');
    }
  };

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to manage your job search pipeline.">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
            {serverError}
          </div>
        )}
        <Input label="Email address" type="email" autoComplete="email" required error={errors.email?.message} {...register('email')} />
        <div>
          <Input label="Password" type="password" autoComplete="current-password" required error={errors.password?.message} {...register('password')} />
          <div className="mt-1.5 text-right">
            <Link to="/forgot-password" className="text-xs font-medium text-brand-600 hover:underline">
              Forgot password?
            </Link>
          </div>
        </div>
        <Button type="submit" loading={isSubmitting} className="w-full">
          Sign in
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-ink-secondary">
        New to JobSprint?{' '}
        <Link to="/register" className="font-medium text-brand-600 hover:underline">
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
};

const registerSchema = z
  .object({
    fullName: z.string().min(2, 'Full name must be at least 2 characters').max(150),
    email: z.string().email('Please enter a valid email address'),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const RegisterPage: React.FC = () => {
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof registerSchema>>({ resolver: zodResolver(registerSchema) });

  const onSubmit = async (values: z.infer<typeof registerSchema>) => {
    setServerError(null);
    try {
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      const res = await authApi.register({
        fullName: values.fullName,
        email: values.email,
        password: values.password,
        timeZone,
      });
      setUser(res.user);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setServerError(err instanceof ApiClientError ? err.message : 'Unable to create account.');
    }
  };

  return (
    <AuthShell title="Create your JobSprint account" subtitle="Your job search, organized.">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
            {serverError}
          </div>
        )}
        <Input label="Full name" autoComplete="name" required error={errors.fullName?.message} {...register('fullName')} />
        <Input label="Email address" type="email" autoComplete="email" required error={errors.email?.message} {...register('email')} />
        <Input
          label="Password"
          type="password"
          autoComplete="new-password"
          required
          helperText="Minimum 8 characters."
          error={errors.password?.message}
          {...register('password')}
        />
        <Input
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          required
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        <Button type="submit" loading={isSubmitting} className="w-full">
          Create account
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-ink-secondary">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-brand-600 hover:underline">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
};

export const VerifyEmailPage: React.FC = () => {
  const [params] = useSearchParams();
  const { refreshUser, user } = useAuth();
  const [token, setToken] = useState(params.get('token') || '');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resendEmail, setResendEmail] = useState(user?.email || '');
  const [resendMsg, setResendMsg] = useState<string | null>(null);

  const verify = async (tok: string) => {
    if (!tok.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await authApi.verifyEmail(tok.trim());
      setStatusMsg(res.message);
      await refreshUser();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const queryToken = params.get('token');
    if (queryToken) {
      verify(queryToken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resendEmail.trim()) return;
    setResendMsg(null);
    try {
      const res = await authApi.resendVerification(resendEmail.trim());
      setResendMsg(res.message);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Could not resend verification email.');
    }
  };

  return (
    <AuthShell title="Verify your email" subtitle="Confirm your email address using the single-use token sent to your inbox.">
      {statusMsg && (
        <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800 dark:border-green-900/50 dark:bg-green-950/30 dark:text-green-300">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p>{statusMsg}</p>
            <Link to="/dashboard" className="mt-1 inline-block font-semibold underline">
              Continue to dashboard
            </Link>
          </div>
        </div>
      )}
      {errorMsg && (
        <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          {errorMsg}
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          verify(token);
        }}
        className="space-y-3"
      >
        <Input
          label="Verification token"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="Paste token from verification email"
          required
        />
        <Button type="submit" loading={busy} className="w-full">
          Verify email
        </Button>
      </form>

      <div className="mt-6 border-t border-line pt-5">
        <p className="mb-2 text-xs font-medium text-ink-secondary">Need a fresh link?</p>
        <form onSubmit={handleResend} className="flex gap-2">
          <Input
            type="email"
            placeholder="you@example.com"
            value={resendEmail}
            onChange={(e) => setResendEmail(e.target.value)}
            aria-label="Email for verification resend"
          />
          <Button type="submit" variant="secondary" className="shrink-0">
            <Mail className="h-4 w-4" />
            Resend
          </Button>
        </form>
        {resendMsg && <p className="mt-2 text-xs text-ink-secondary">{resendMsg}</p>}
      </div>
    </AuthShell>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await authApi.forgotPassword(email);
      setMessage(res.message);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Request failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell title="Reset your password" subtitle="Enter your email address and we will send password reset instructions.">
      {message ? (
        <div className="space-y-4">
          <div className="rounded-lg border border-green-200 bg-green-50 p-3.5 text-sm text-green-800 dark:border-green-900/50 dark:bg-green-950/30 dark:text-green-300">
            {message}
          </div>
          <Link to="/login">
            <Button variant="secondary" className="w-full">
              Return to sign in
            </Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          {error && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}
          <Input
            label="Email address"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
          <Button type="submit" loading={submitting} className="w-full">
            Send reset instructions
          </Button>
          <p className="text-center text-sm text-ink-secondary">
            <Link to="/login" className="font-medium text-brand-600 hover:underline">
              Back to sign in
            </Link>
          </p>
        </form>
      )}
    </AuthShell>
  );
};

const resetSchema = z
  .object({
    token: z.string().min(1, 'Reset token is required'),
    newPassword: z.string().min(8, 'Password must be at least 8 characters').max(128),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const ResetPasswordPage: React.FC = () => {
  const [params] = useSearchParams();
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof resetSchema>>({
    resolver: zodResolver(resetSchema),
    defaultValues: { token: params.get('token') || '' },
  });

  const onSubmit = async (values: z.infer<typeof resetSchema>) => {
    setServerError(null);
    try {
      const res = await authApi.resetPassword({ token: values.token, newPassword: values.newPassword });
      setDoneMsg(res.message);
    } catch (err) {
      setServerError(err instanceof ApiClientError ? err.message : 'Unable to reset password.');
    }
  };

  return (
    <AuthShell title="Choose a new password" subtitle="Resetting your password revokes all existing active sessions.">
      {doneMsg ? (
        <div className="space-y-4">
          <div className="rounded-lg border border-green-200 bg-green-50 p-3.5 text-sm text-green-800 dark:border-green-900/50 dark:bg-green-950/30 dark:text-green-300">
            {doneMsg}
          </div>
          <Link to="/login">
            <Button className="w-full">Sign in with new password</Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {serverError && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {serverError}
            </div>
          )}
          <Input label="Reset token" required error={errors.token?.message} {...register('token')} />
          <Input label="New password" type="password" required error={errors.newPassword?.message} {...register('newPassword')} />
          <Input label="Confirm new password" type="password" required error={errors.confirmPassword?.message} {...register('confirmPassword')} />
          <Button type="submit" loading={isSubmitting} className="w-full">
            Reset password
          </Button>
        </form>
      )}
    </AuthShell>
  );
};
