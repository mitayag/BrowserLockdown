'use client';

import { useEffect, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { Select } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { AppSetting } from '@/lib/types';
import { useFetch } from '@/lib/use-fetch';

function settingValue(settings: AppSetting[], key: string): string {
  return settings.find((setting) => setting.key === key)?.value ?? '';
}

export default function SettingsPage() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useFetch<AppSetting[]>(
    () => api.get<AppSetting[]>('/api/settings'),
    [],
  );

  const [orgName, setOrgName] = useState('');
  const [orgAbbreviation, setOrgAbbreviation] = useState('');
  const [primaryColor, setPrimaryColor] = useState('#7A1E3C');
  const [accentColor, setAccentColor] = useState('#C9A227');
  const [registrationOpen, setRegistrationOpen] = useState('false');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (data) {
      setOrgName(settingValue(data, 'organization.name'));
      setOrgAbbreviation(settingValue(data, 'organization.abbreviation'));
      setPrimaryColor(settingValue(data, 'brand.primary_color') || '#7A1E3C');
      setAccentColor(settingValue(data, 'brand.accent_color') || '#C9A227');
      setRegistrationOpen(
        settingValue(data, 'platform.registration_open') || 'false',
      );
    }
  }, [data]);

  if (user?.role !== 'ADMIN') {
    return (
      <div className="max-w-xl">
        <Alert tone="error" title="Access denied">
          You do not have permission to view this page.
        </Alert>
      </div>
    );
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    setSaving(true);
    try {
      await api.patch('/api/settings', {
        settings: {
          'organization.name': orgName,
          'organization.abbreviation': orgAbbreviation,
          'brand.primary_color': primaryColor,
          'brand.accent_color': accentColor,
          'platform.registration_open': registrationOpen,
        },
      });
      setFeedback({ tone: 'success', message: 'Settings saved.' });
      reload();
    } catch (err) {
      setFeedback({
        tone: 'error',
        message:
          err instanceof ApiError ? err.message : 'Unable to save settings.',
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Settings"
        description="Configure application-wide settings."
      />

      {feedback ? (
        <div className="mb-4 max-w-2xl">
          <Alert tone={feedback.tone}>{feedback.message}</Alert>
        </div>
      ) : null}

      {loading ? (
        <div className="flex justify-center py-16">
          <Spinner className="h-6 w-6" />
        </div>
      ) : error ? (
        <div className="max-w-xl">
          <Alert tone="error" title="Unable to load settings">
            {error}
          </Alert>
        </div>
      ) : (
        <form onSubmit={handleSave} className="max-w-2xl space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Organization</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="org-name">Institution name</Label>
                <Input
                  id="org-name"
                  value={orgName}
                  onChange={(event) => setOrgName(event.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="org-abbreviation">Abbreviation</Label>
                <Input
                  id="org-abbreviation"
                  value={orgAbbreviation}
                  onChange={(event) => setOrgAbbreviation(event.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Branding</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-slate-500">
                Placeholder colors inspired by the Holy Angel University
                identity. Replace with official brand values before production.
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="primary-color">Primary color</Label>
                  <Input
                    id="primary-color"
                    type="color"
                    className="h-10 p-1"
                    value={primaryColor}
                    onChange={(event) => setPrimaryColor(event.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="accent-color">Accent color</Label>
                  <Input
                    id="accent-color"
                    type="color"
                    className="h-10 p-1"
                    value={accentColor}
                    onChange={(event) => setAccentColor(event.target.value)}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Platform</CardTitle>
            </CardHeader>
            <CardContent>
              <div>
                <Label htmlFor="registration-open">Account registration</Label>
                <Select
                  id="registration-open"
                  value={registrationOpen}
                  onChange={(event) => setRegistrationOpen(event.target.value)}
                >
                  <option value="false">Closed (administrator only)</option>
                  <option value="true">Open self-service</option>
                </Select>
              </div>
            </CardContent>
          </Card>

          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save settings'}
          </Button>
        </form>
      )}
    </div>
  );
}
