'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field-error';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import {
  ROLE_LABELS,
  USER_ROLES,
  type UserRole,
} from '@/lib/types';

export interface UserFormValues {
  fullName: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  password: string;
}

export interface UserFormProps {
  mode: 'create' | 'edit';
  initial?: UserFormValues;
  emailLocked?: boolean;
  submitLabel: string;
  onSubmit: (values: UserFormValues) => Promise<void>;
  onCancel?: () => void;
}

const emptyValues: UserFormValues = {
  fullName: '',
  email: '',
  role: 'STUDENT',
  isActive: true,
  password: '',
};

export function UserForm({
  mode,
  initial,
  emailLocked,
  submitLabel,
  onSubmit,
  onCancel,
}: UserFormProps) {
  const [values, setValues] = useState<UserFormValues>(initial ?? emptyValues);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const passwordInvalid =
    mode === 'create' && values.password.length < 8;
  const emailInvalid =
    mode === 'create' && !/.+@.+\..+/.test(values.email);

  function update<K extends keyof UserFormValues>(
    key: K,
    value: UserFormValues[K],
  ) {
    setValues((previous) => ({ ...previous, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit(values);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save user.');
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {error ? <FieldError message={error} /> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="fullName">Full name</Label>
          <Input
            id="fullName"
            required
            minLength={2}
            value={values.fullName}
            onChange={(event) => update('fullName', event.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            required
            disabled={emailLocked}
            value={values.email}
            onChange={(event) => update('email', event.target.value)}
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="role">Role</Label>
          <Select
            id="role"
            value={values.role}
            onChange={(event) => update('role', event.target.value as UserRole)}
          >
            {USER_ROLES.map((role) => (
              <option key={role} value={role}>
                {ROLE_LABELS[role]}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="password">
            {mode === 'create' ? 'Temporary password' : 'Reset password'}
          </Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            minLength={mode === 'create' ? 8 : 0}
            value={values.password}
            placeholder={
              mode === 'create' ? 'At least 8 characters' : 'Leave blank to keep'
            }
            onChange={(event) => update('password', event.target.value)}
          />
          {mode === 'create' ? (
            <p className="mt-1 text-xs text-slate-400">At least 8 characters.</p>
          ) : null}
        </div>
      </div>

      {mode === 'edit' ? (
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-slate-300 text-brand-700 focus:ring-brand-600"
            checked={values.isActive}
            onChange={(event) => update('isActive', event.target.checked)}
          />
          Account active
        </label>
      ) : null}

      <div className="flex items-center gap-2 pt-1">
        <Button
          type="submit"
          disabled={
            submitting ||
            values.fullName.trim().length < 2 ||
            emailInvalid ||
            passwordInvalid
          }
        >
          {submitting ? 'Saving…' : submitLabel}
        </Button>
        {onCancel ? (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
      </div>
    </form>
  );
}
