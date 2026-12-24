import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Sun, Moon, Monitor, KeyRound, Trash2, Sparkles, Save } from 'lucide-react';
import { aiApi, authApi, profileApi } from '../services/endpoints';
import { useTheme } from '../hooks/useTheme';
import { useAuth } from '../hooks/useAuth';
import type { ThemePreference } from '../types/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { ErrorState, Skeleton } from '../components/ui/States';
import { useToast } from '../components/ui/Toast';

export const SettingsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { setTheme } = useTheme();
  const { setUser } = useAuth();
  const { toast } = useToast();

  // Preferences state
  const [themePref, setThemePref] = useState<ThemePreference>('SYSTEM');
  const [emailReminders, setEmailReminders] = useState(true);
  const [inAppReminders, setInAppReminders] = useState(true);
  const [interviewHours, setInterviewHours] = useState('24');
  const [followUpHours, setFollowUpHours] = useState('24');
  const [weeklyDigest, setWeeklyDigest] = useState(false);

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  // Delete account state
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmation, setDeleteConfirmation] = useState('');

  const prefsQuery = useQuery({
    queryKey: ['preferences'],
    queryFn: () => profileApi.getPreferences(),
  });

  const aiStatusQuery = useQuery({
    queryKey: ['ai', 'status'],
    queryFn: () => aiApi.status(),
  });

  useEffect(() => {
    const p = prefsQuery.data;
    if (!p) return;
    setThemePref(p.theme);
    setEmailReminders(p.emailRemindersEnabled);
    setInAppReminders(p.inAppRemindersEnabled);
    setInterviewHours(String(p.interviewReminderHoursBefore));
    setFollowUpHours(String(p.followUpReminderHoursBefore));
    setWeeklyDigest(p.weeklyDigestEnabled);
  }, [prefsQuery.data]);

  const savePrefsMutation = useMutation({
    mutationFn: () =>
      profileApi.updatePreferences({
        theme: themePref,
        emailRemindersEnabled: emailReminders,
        inAppRemindersEnabled: inAppReminders,
        interviewReminderHoursBefore: Number(interviewHours) || 24,
        followUpReminderHoursBefore: Number(followUpHours) || 24,
        weeklyDigestEnabled: weeklyDigest,
      }),
    onSuccess: (saved) => {
      setTheme(saved.theme);
      queryClient.invalidateQueries({ queryKey: ['preferences'] });
      toast({ tone: 'success', title: 'Preferences updated' });
    },
    onError: (err) => {
      toast({ tone: 'error', title: 'Could not save preferences', description: err instanceof Error ? err.message : '' });
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: () => authApi.changePassword({ currentPassword, newPassword }),
    onSuccess: (res) => {
      toast({ tone: 'success', title: 'Password changed', description: res.message });
      queryClient.clear();
      setUser(null);
      navigate('/login', { replace: true });
    },
    onError: (err) => {
      toast({ tone: 'error', title: 'Password change failed', description: err instanceof Error ? err.message : '' });
    },
  });

  const deleteAccountMutation = useMutation({
    mutationFn: () =>
      profileApi.deleteAccount({
        password: deletePassword,
        confirmation: deleteConfirmation,
      }),
    onSuccess: () => {
      toast({ tone: 'success', title: 'Account deleted' });
      queryClient.clear();
      setUser(null);
      navigate('/', { replace: true });
    },
    onError: (err) => {
      toast({ tone: 'error', title: 'Deletion failed', description: err instanceof Error ? err.message : '' });
    },
  });

  if (prefsQuery.isLoading) {
    return <Skeleton className="h-96 w-full" />;
  }
  if (prefsQuery.isError) {
    return <ErrorState onRetry={() => prefsQuery.refetch()} />;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-ink-primary">Settings</h2>
        <p className="text-sm text-ink-secondary">Manage appearance, reminder channels, password security, and account data.</p>
      </div>

      {/* Appearance & Notification Preferences */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Appearance & Notifications</CardTitle>
            <CardDescription>Choose your theme and how JobSprint notifies you about upcoming events.</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              savePrefsMutation.mutate();
            }}
            className="space-y-5"
          >
            <div>
              <label className="block text-sm font-medium text-ink-primary">Theme</label>
              <div className="mt-2 grid grid-cols-3 gap-3">
                {(
                  [
                    ['LIGHT', 'Light', Sun],
                    ['DARK', 'Dark', Moon],
                    ['SYSTEM', 'System', Monitor],
                  ] as const
                ).map(([value, label, Icon]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => {
                      setThemePref(value);
                      setTheme(value);
                    }}
                    className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors ${
                      themePref === value
                        ? 'border-brand-600 bg-brand-50 text-brand-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                        : 'border-line bg-canvas text-ink-secondary hover:text-ink-primary'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 border-t border-line pt-4 text-sm">
              <label className="flex items-center justify-between gap-4">
                <div>
                  <span className="font-medium text-ink-primary">In-app notifications</span>
                  <p className="text-xs text-ink-secondary">Show reminder alerts in the JobSprint notification center.</p>
                </div>
                <input
                  type="checkbox"
                  checked={inAppReminders}
                  onChange={(e) => setInAppReminders(e.target.checked)}
                />
              </label>

              <label className="flex items-center justify-between gap-4">
                <div>
                  <span className="font-medium text-ink-primary">Email reminders</span>
                  <p className="text-xs text-ink-secondary">Receive emails for upcoming interviews and follow-ups when mail delivery is enabled.</p>
                </div>
                <input
                  type="checkbox"
                  checked={emailReminders}
                  onChange={(e) => setEmailReminders(e.target.checked)}
                />
              </label>

              <label className="flex items-center justify-between gap-4">
                <div>
                  <span className="font-medium text-ink-primary">Weekly digest</span>
                  <p className="text-xs text-ink-secondary">Opt in to a weekly summary of active applications and pending follow-ups.</p>
                </div>
                <input
                  type="checkbox"
                  checked={weeklyDigest}
                  onChange={(e) => setWeeklyDigest(e.target.checked)}
                />
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Interview reminder lead time (hours)"
                type="number"
                min="1"
                max="168"
                value={interviewHours}
                onChange={(e) => setInterviewHours(e.target.value)}
              />
              <Input
                label="Follow-up reminder lead time (hours)"
                type="number"
                min="1"
                max="168"
                value={followUpHours}
                onChange={(e) => setFollowUpHours(e.target.value)}
              />
            </div>

            <div className="flex justify-end border-t border-line pt-4">
              <Button type="submit" loading={savePrefsMutation.isPending}>
                <Save className="h-4 w-4" /> Save Preferences
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Optional AI Extension Status */}
      {aiStatusQuery.data && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-brand-600" />
              <div>
                <CardTitle>Optional AI Assistant</CardTitle>
                <CardDescription>Feature-flagged provider integration; core platform works completely without AI credentials.</CardDescription>
              </div>
            </div>
            <Badge tone={aiStatusQuery.data.configured ? 'success' : 'neutral'}>
              {aiStatusQuery.data.configured ? 'Configured' : 'Disabled'}
            </Badge>
          </CardHeader>
          <CardContent className="text-sm text-ink-secondary">
            {aiStatusQuery.data.notice}
          </CardContent>
        </Card>
      )}

      {/* Password Security */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-brand-600" />
            <div>
              <CardTitle>Change Password</CardTitle>
              <CardDescription>Changing your password revokes all active refresh sessions.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (newPassword !== confirmNewPassword) {
                toast({ tone: 'error', title: 'Passwords do not match' });
                return;
              }
              changePasswordMutation.mutate();
            }}
            className="space-y-4"
          >
            <Input
              label="Current password"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="New password"
                type="password"
                minLength={8}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
              <Input
                label="Confirm new password"
                type="password"
                minLength={8}
                required
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
              />
            </div>
            <div className="flex justify-end">
              <Button type="submit" variant="secondary" loading={changePasswordMutation.isPending}>
                Update Password
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Danger Zone: Account Deletion */}
      <Card className="border-red-200 dark:border-red-900/60">
        <CardHeader>
          <div className="flex items-center gap-2">
            <Trash2 className="h-4 w-4 text-status-error" />
            <div>
              <CardTitle className="text-status-error">Delete Account</CardTitle>
              <CardDescription>
                Permanently delete your account, applications, notes, interviews, follow-ups, and uploaded avatar. This cannot be undone.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              deleteAccountMutation.mutate();
            }}
            className="space-y-4"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Current password"
                type="password"
                required
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
              />
              <Input
                label='Type "DELETE" to confirm'
                required
                placeholder="DELETE"
                value={deleteConfirmation}
                onChange={(e) => setDeleteConfirmation(e.target.value)}
              />
            </div>
            <div className="flex justify-end">
              <Button
                type="submit"
                variant="danger"
                loading={deleteAccountMutation.isPending}
                disabled={deleteConfirmation !== 'DELETE' || !deletePassword}
              >
                Permanently Delete Account
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};
