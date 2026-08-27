'use client';

import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import {
  defaultPolicyValue,
  PolicyForm,
  type PolicyFormValue,
} from '@/components/exams/policy-form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { ExamPolicy, Paginated } from '@/lib/types';
import { useFetch } from '@/lib/use-fetch';
import { formatDate } from '@/lib/utils';

type ControlKey =
  | 'restrictCopyPaste'
  | 'restrictPrinting'
  | 'restrictExternalNavigation'
  | 'restrictApplicationSwitching'
  | 'restrictScreenCapture'
  | 'webcamRequired'
  | 'monitoringEnabled'
  | 'deviceCheckRequired';

const CONTROL_LABELS: { key: ControlKey; label: string }[] = [
  { key: 'restrictCopyPaste', label: 'Copy/paste' },
  { key: 'restrictPrinting', label: 'Printing' },
  { key: 'restrictExternalNavigation', label: 'Navigation' },
  { key: 'restrictApplicationSwitching', label: 'App switching' },
  { key: 'restrictScreenCapture', label: 'Screen capture' },
  { key: 'webcamRequired', label: 'Webcam' },
  { key: 'monitoringEnabled', label: 'Monitoring' },
  { key: 'deviceCheckRequired', label: 'Device check' },
];

function enabledControls(policy: ExamPolicy): string[] {
  return CONTROL_LABELS.filter(({ key }) => policy[key] === true).map(
    ({ label }) => label,
  );
}

export default function PoliciesPage() {
  const { user } = useAuth();
  const [reloadKey, setReloadKey] = useState(0);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);
  const [editing, setEditing] = useState<ExamPolicy | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const { data, loading, error } = useFetch<Paginated<ExamPolicy>>(
    () => api.get<Paginated<ExamPolicy>>('/api/policies?pageSize=100'),
    [reloadKey],
  );

  if (!user || (user.role !== 'ADMIN' && user.role !== 'FACULTY')) {
    return (
      <div className="max-w-xl">
        <Alert tone="error" title="Access denied">
          You do not have permission to view this page.
        </Alert>
      </div>
    );
  }

  const isAdmin = user.role === 'ADMIN';

  async function handleSave(
    mode: 'create' | 'edit',
    name: string,
    description: string,
    policy: PolicyFormValue,
  ) {
    setFeedback(null);
    const body = {
      name,
      description: description || undefined,
      restrictCopyPaste: policy.restrictCopyPaste,
      restrictPrinting: policy.restrictPrinting,
      restrictExternalNavigation: policy.restrictExternalNavigation,
      restrictApplicationSwitching: policy.restrictApplicationSwitching,
      restrictScreenCapture: policy.restrictScreenCapture,
      webcamRequired: policy.webcamRequired,
      monitoringEnabled: policy.monitoringEnabled,
      authorizedExitBehavior: policy.authorizedExitBehavior,
      maxMonitors: policy.maxMonitors,
      blockExternalStorage: policy.blockExternalStorage,
      deviceCheckRequired: policy.deviceCheckRequired,
    };
    try {
      if (mode === 'create') {
        await api.post('/api/policies', body);
      } else if (editing) {
        await api.patch(`/api/policies/${editing.id}`, body);
      }
      setShowCreate(false);
      setEditing(null);
      setFeedback({ tone: 'success', message: 'Policy preset saved.' });
      setReloadKey((key) => key + 1);
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err instanceof ApiError ? err.message : 'Unable to save preset.',
      });
    }
  }

  async function handleDelete(preset: ExamPolicy) {
    if (!window.confirm(`Delete preset "${preset.name}"?`)) {
      return;
    }
    try {
      await api.delete(`/api/policies/${preset.id}`);
      setFeedback({ tone: 'success', message: 'Preset deleted.' });
      setReloadKey((key) => key + 1);
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err instanceof ApiError ? err.message : 'Unable to delete preset.',
      });
    }
  }

  function presetValue(preset: ExamPolicy): PolicyFormValue {
    return {
      presetId: '',
      name: preset.name,
      restrictCopyPaste: preset.restrictCopyPaste,
      restrictPrinting: preset.restrictPrinting,
      restrictExternalNavigation: preset.restrictExternalNavigation,
      restrictApplicationSwitching: preset.restrictApplicationSwitching,
      restrictScreenCapture: preset.restrictScreenCapture,
      webcamRequired: preset.webcamRequired,
      monitoringEnabled: preset.monitoringEnabled,
      authorizedExitBehavior: preset.authorizedExitBehavior,
      maxMonitors: preset.maxMonitors,
      blockExternalStorage: preset.blockExternalStorage,
      deviceCheckRequired: preset.deviceCheckRequired,
    };
  }

  return (
    <div>
      <PageHeader
        title="Policy Presets"
        description="Reusable lockdown and monitoring templates."
        actions={
          isAdmin ? (
            <Button onClick={() => setShowCreate((value) => !value)}>
              {showCreate ? 'Close' : 'New preset'}
            </Button>
          ) : null
        }
      />

      {feedback ? (
        <div className="mb-4 max-w-2xl">
          <Alert tone={feedback.tone}>{feedback.message}</Alert>
        </div>
      ) : null}

      {showCreate ? (
        <PresetForm
          presets={[]}
          submitLabel="Create preset"
          onSubmit={async (name, description, policy) =>
            handleSave('create', name, description, policy)
          }
          onCancel={() => setShowCreate(false)}
        />
      ) : null}

      {editing ? (
        <PresetForm
          presets={[]}
          initial={presetValue(editing)}
          description={editing.description ?? ''}
          submitLabel="Save preset"
          onSubmit={async (name, description, policy) =>
            handleSave('edit', name, description, policy)
          }
          onCancel={() => setEditing(null)}
        />
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Presets</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-12">
              <Spinner className="h-6 w-6" />
            </div>
          ) : error ? (
            <Alert tone="error" title="Unable to load presets">
              {error}
            </Alert>
          ) : !data || data.items.length === 0 ? (
            <EmptyState
              title="No presets yet"
              description={
                isAdmin
                  ? 'Create a preset to reuse across exams.'
                  : 'No presets have been published yet.'
              }
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.items.map((preset) => {
                const controls = enabledControls(preset);
                return (
                  <li
                    key={preset.id}
                    className="flex flex-col gap-2 py-4 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div>
                      <p className="font-medium text-slate-800">{preset.name}</p>
                      <p className="mt-0.5 text-sm text-slate-500">
                        {preset.description ?? 'No description'}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {controls.length === 0 ? (
                          <Badge tone="neutral">No controls</Badge>
                        ) : (
                          controls.map((label) => (
                            <Badge key={label} tone="brand">
                              {label}
                            </Badge>
                          ))
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 text-xs text-slate-400">
                      <span>{formatDate(preset.updatedAt)}</span>
                      {isAdmin ? (
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setEditing(preset)}
                          >
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-red-600 hover:bg-red-50"
                            onClick={() => handleDelete(preset)}
                          >
                            Delete
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function PresetForm({
  presets,
  initial,
  description,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  presets: ExamPolicy[];
  initial?: PolicyFormValue;
  description?: string;
  submitLabel: string;
  onSubmit: (
    name: string,
    description: string,
    policy: PolicyFormValue,
  ) => Promise<void>;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [desc, setDesc] = useState(description ?? '');
  const [policy, setPolicy] = useState<PolicyFormValue>(
    initial ?? defaultPolicyValue(),
  );
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      await onSubmit(name, desc, policy);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="mb-6 max-w-3xl">
      <CardHeader>
        <CardTitle>{submitLabel}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="preset-name">Name</Label>
              <Input
                id="preset-name"
                required
                minLength={2}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="preset-description">Description (optional)</Label>
              <Input
                id="preset-description"
                value={desc}
                onChange={(event) => setDesc(event.target.value)}
              />
            </div>
          </div>
          <PolicyForm
            presets={presets}
            value={policy}
            onChange={setPolicy}
          />
          <div className="flex gap-2">
            <Button type="submit" disabled={saving || name.trim().length < 2}>
              {saving ? 'Saving…' : submitLabel}
            </Button>
            {onCancel ? (
              <Button type="button" variant="ghost" onClick={onCancel}>
                Cancel
              </Button>
            ) : null}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
