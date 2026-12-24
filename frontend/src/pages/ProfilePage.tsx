import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Upload, Trash2, Save } from 'lucide-react';
import { profileApi } from '../services/endpoints';
import { getApiBaseUrl } from '../services/apiClient';
import { useAuth } from '../hooks/useAuth';
import type { WorkMode } from '../types/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Input';
import { ErrorState, Skeleton } from '../components/ui/States';
import { useToast } from '../components/ui/Toast';
import { COMMON_TIME_ZONES } from '../utils/format';

export const ProfilePage: React.FC = () => {
  const queryClient = useQueryClient();
  const { refreshUser } = useAuth();
  const { toast } = useToast();

  const [fullName, setFullName] = useState('');
  const [targetRolesText, setTargetRolesText] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [locationsText, setLocationsText] = useState('');
  const [preferredWorkModes, setPreferredWorkModes] = useState<WorkMode[]>([]);
  const [expectedSalary, setExpectedSalary] = useState('');
  const [expectedSalaryCurrency, setExpectedSalaryCurrency] = useState('USD');
  const [timeZone, setTimeZone] = useState('UTC');
  const [avatarBust, setAvatarBust] = useState(0);

  const profileQuery = useQuery({
    queryKey: ['profile'],
    queryFn: () => profileApi.get(),
  });

  useEffect(() => {
    const p = profileQuery.data;
    if (!p) return;
    setFullName(p.fullName);
    setTargetRolesText(p.targetRoles.join(', '));
    setSkillsText(p.skills.join(', '));
    setLocationsText(p.preferredLocations.join(', '));
    setPreferredWorkModes(p.preferredWorkModes);
    setExpectedSalary(p.expectedSalary != null ? String(p.expectedSalary) : '');
    setExpectedSalaryCurrency(p.expectedSalaryCurrency || 'USD');
    setTimeZone(p.timeZone || 'UTC');
  }, [profileQuery.data]);

  const updateMutation = useMutation({
    mutationFn: () =>
      profileApi.update({
        fullName: fullName.trim(),
        targetRoles: splitCsv(targetRolesText),
        skills: splitCsv(skillsText),
        preferredLocations: splitCsv(locationsText),
        preferredWorkModes,
        expectedSalary: expectedSalary ? Number(expectedSalary) : null,
        expectedSalaryCurrency: expectedSalaryCurrency.toUpperCase(),
        timeZone,
        version: profileQuery.data?.version,
      }),
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      await refreshUser();
      toast({ tone: 'success', title: 'Profile saved' });
    },
    onError: (err) => {
      toast({ tone: 'error', title: 'Update failed', description: err instanceof Error ? err.message : '' });
    },
  });

  const avatarMutation = useMutation({
    mutationFn: (file: File) => profileApi.uploadAvatar(file),
    onSuccess: async () => {
      setAvatarBust((b) => b + 1);
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      await refreshUser();
      toast({ tone: 'success', title: 'Profile picture updated' });
    },
    onError: (err) => {
      toast({ tone: 'error', title: 'Upload rejected', description: err instanceof Error ? err.message : '' });
    },
  });

  const removeAvatarMutation = useMutation({
    mutationFn: () => profileApi.removeAvatar(),
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      await refreshUser();
      toast({ tone: 'success', title: 'Profile picture removed' });
    },
  });

  const toggleWorkMode = (m: WorkMode) => {
    setPreferredWorkModes((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]));
  };

  if (profileQuery.isLoading) {
    return <Skeleton className="h-96 w-full" />;
  }
  if (profileQuery.isError || !profileQuery.data) {
    return <ErrorState onRetry={() => profileQuery.refetch()} />;
  }

  const profile = profileQuery.data;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-ink-primary">Job Seeker Profile</h2>
        <p className="text-sm text-ink-secondary">
          Configure your target roles, skills, location preferences, expected compensation, and time zone.
        </p>
      </div>

      {/* Avatar Card */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Profile Picture</CardTitle>
            <CardDescription>PNG, JPEG, or WebP up to 2 MB. Stored securely outside the application source tree.</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-5">
          {profile.hasAvatar ? (
            <img
              src={profile.avatarUrl || `${getApiBaseUrl()}/users/me/avatar?v=${avatarBust}`}
              alt={profile.fullName}
              className="h-20 w-20 rounded-full border border-line object-cover"
            />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-brand-600 text-xl font-bold text-white">
              {profile.fullName
                .split(' ')
                .map((x) => x[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-canvas-surface px-4 py-2 text-sm font-medium text-ink-primary hover:bg-canvas-subtle">
              <Upload className="h-4 w-4" />
              {avatarMutation.isPending ? 'Uploading...' : 'Upload Image'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) avatarMutation.mutate(file);
                  e.target.value = '';
                }}
              />
            </label>
            {profile.hasAvatar && (
              <Button variant="ghost" size="sm" onClick={() => removeAvatarMutation.mutate()}>
                <Trash2 className="h-4 w-4" /> Remove
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Profile Details Form */}
      <Card>
        <CardHeader>
          <CardTitle>Career Preferences</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateMutation.mutate();
            }}
            className="space-y-4"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Full name" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
              <Input label="Email address" value={profile.email} disabled helperText="Account email address." />
            </div>

            <Input
              label="Target job roles"
              placeholder="Senior Full-Stack Engineer, Staff Backend Engineer"
              helperText="Comma-separated"
              value={targetRolesText}
              onChange={(e) => setTargetRolesText(e.target.value)}
            />

            <Input
              label="Core skills"
              placeholder="Java, Spring Boot, React, TypeScript, MySQL"
              helperText="Comma-separated"
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
            />

            <Input
              label="Preferred locations"
              placeholder="Remote, New York, San Francisco"
              helperText="Comma-separated"
              value={locationsText}
              onChange={(e) => setLocationsText(e.target.value)}
            />

            <div>
              <span className="block text-sm font-medium text-ink-primary">Preferred work modes</span>
              <div className="mt-2 flex flex-wrap gap-4 text-sm">
                {(
                  [
                    ['REMOTE', 'Remote'],
                    ['HYBRID', 'Hybrid'],
                    ['ON_SITE', 'On-site'],
                  ] as const
                ).map(([val, label]) => (
                  <label key={val} className="flex items-center gap-2 text-ink-primary">
                    <input
                      type="checkbox"
                      checked={preferredWorkModes.includes(val)}
                      onChange={() => toggleWorkMode(val)}
                    />
                    {label}
                  </label>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <Input
                label="Expected salary"
                type="number"
                min="0"
                step="500"
                value={expectedSalary}
                onChange={(e) => setExpectedSalary(e.target.value)}
              />
              <Input
                label="Currency"
                maxLength={3}
                value={expectedSalaryCurrency}
                onChange={(e) => setExpectedSalaryCurrency(e.target.value)}
              />
              <Select label="Time zone" required value={timeZone} onChange={(e) => setTimeZone(e.target.value)}>
                {!COMMON_TIME_ZONES.includes(timeZone) && <option value={timeZone}>{timeZone}</option>}
                {COMMON_TIME_ZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </Select>
            </div>

            <div className="flex justify-end border-t border-line pt-4">
              <Button type="submit" loading={updateMutation.isPending}>
                <Save className="h-4 w-4" /> Save Profile
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

function splitCsv(text: string): string[] {
  return text
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
}
