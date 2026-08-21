'use client';

import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Badge, roleTone } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { FieldError } from '@/components/ui/field-error';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { ROLE_LABELS } from '@/lib/types';
import { formatDate } from '@/lib/utils';

export default function ProfilePage() {
  const { user } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [status, setStatus] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const confirmMismatch = newPassword !== confirmPassword;

  async function handleChangePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus(null);
    if (confirmMismatch) {
      setStatus({ tone: 'error', message: 'New passwords do not match.' });
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/api/users/me/password', {
        currentPassword,
        newPassword,
      });
      setStatus({ tone: 'success', message: 'Password updated successfully.' });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setStatus({
        tone: 'error',
        message:
          err instanceof ApiError ? err.message : 'Unable to update password.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  if (!user) {
    return null;
  }

  return (
    <div>
      <PageHeader title="My Profile" description="Your account details." />

      <div className="grid max-w-3xl gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Account</CardTitle>
            <Badge tone={roleTone(user.role)}>{ROLE_LABELS[user.role]}</Badge>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-sm text-slate-500">Full name</dt>
                <dd className="mt-0.5 text-sm font-medium text-slate-900">
                  {user.fullName}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-slate-500">Email</dt>
                <dd className="mt-0.5 text-sm font-medium text-slate-900">
                  {user.email}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-slate-500">Status</dt>
                <dd className="mt-0.5 text-sm font-medium text-slate-900">
                  {user.isActive ? 'Active' : 'Disabled'}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-slate-500">Member since</dt>
                <dd className="mt-0.5 text-sm font-medium text-slate-900">
                  {formatDate(user.createdAt)}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Change password</CardTitle>
          </CardHeader>
          <CardContent>
            {status ? (
              <div className="mb-4">
                <Alert tone={status.tone}>{status.message}</Alert>
              </div>
            ) : null}
            <form
              onSubmit={handleChangePassword}
              className="max-w-sm space-y-4"
              noValidate
            >
              <div>
                <Label htmlFor="current-password">Current password</Label>
                <Input
                  id="current-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="new-password">New password</Label>
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                />
                <p className="mt-1 text-xs text-slate-400">
                  At least 8 characters.
                </p>
              </div>
              <div>
                <Label htmlFor="confirm-password">Confirm new password</Label>
                <Input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                />
                <FieldError
                  message={
                    confirmMismatch && confirmPassword
                      ? 'New passwords do not match.'
                      : null
                  }
                />
              </div>
              <Button
                type="submit"
                disabled={
                  submitting ||
                  !currentPassword ||
                  newPassword.length < 8 ||
                  confirmMismatch
                }
              >
                {submitting ? 'Updating…' : 'Update password'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
