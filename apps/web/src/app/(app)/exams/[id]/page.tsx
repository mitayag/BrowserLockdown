'use client';

import { use, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ExamStatusBadge } from '@/components/exams/status-badge';
import {
  ExamForm,
  type ExamFormValues,
  type ExamSubmitPayload,
} from '@/components/exams/exam-form';
import { defaultPolicyValue } from '@/components/exams/policy-form';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type {
  CourseSelectOption,
  ExamDetail,
  ExamPolicy,
  Paginated,
  PublishValidationResult,
} from '@/lib/types';
import { useFetch } from '@/lib/use-fetch';
import { toDatetimeLocal } from '@/lib/utils';

export default function ExamDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user } = useAuth();
  const router = useRouter();
  const [reloadKey, setReloadKey] = useState(0);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'error';
    message: string;
    issues?: string[];
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const { data: exam, loading, error } = useFetch<ExamDetail>(
    () => api.get<ExamDetail>(`/api/exams/${id}`),
    [id, reloadKey],
  );
  const { data: courses } = useFetch<CourseSelectOption[]>(
    () => api.get<CourseSelectOption[]>('/api/courses/select'),
    [],
  );
  const { data: presetPage } = useFetch<Paginated<ExamPolicy>>(
    () => api.get<Paginated<ExamPolicy>>('/api/policies?pageSize=100'),
    [],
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

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Spinner className="h-7 w-7" />
      </div>
    );
  }

  if (error || !exam) {
    return (
      <div className="max-w-xl">
        <Alert tone="error" title="Unable to load exam">
          {error ?? 'Exam not found.'}
        </Alert>
        <button
          onClick={() => router.back()}
          className="mt-3 text-sm font-medium text-brand-700 hover:underline"
        >
          Go back
        </button>
      </div>
    );
  }

  const presets = presetPage?.items ?? [];
  const courseOptions = courses ?? [];

  const initial: ExamFormValues = {
    courseId: exam.courseId,
    title: exam.title,
    description: exam.description ?? '',
    startsAt: toDatetimeLocal(exam.startsAt),
    endsAt: toDatetimeLocal(exam.endsAt),
    durationMinutes:
      exam.durationMinutes != null ? String(exam.durationMinutes) : '',
    canvasUrl: exam.canvasUrl ?? '',
    policy: exam.policy
      ? {
          presetId: '',
          name: exam.policy.name,
          restrictCopyPaste: exam.policy.restrictCopyPaste,
          restrictPrinting: exam.policy.restrictPrinting,
          restrictExternalNavigation: exam.policy.restrictExternalNavigation,
          restrictApplicationSwitching: exam.policy.restrictApplicationSwitching,
          restrictScreenCapture: exam.policy.restrictScreenCapture,
          webcamRequired: exam.policy.webcamRequired,
          monitoringEnabled: exam.policy.monitoringEnabled,
          authorizedExitBehavior: exam.policy.authorizedExitBehavior,
          maxMonitors: exam.policy.maxMonitors,
          blockExternalStorage: exam.policy.blockExternalStorage,
          deviceCheckRequired: exam.policy.deviceCheckRequired,
        }
      : defaultPolicyValue(),
  };

  async function handleUpdate(payload: ExamSubmitPayload) {
    setFeedback(null);
    try {
      await api.patch(`/api/exams/${id}`, payload);
      setFeedback({ tone: 'success', message: 'Exam saved.' });
      setReloadKey((key) => key + 1);
    } catch (err) {
      throw new Error(err instanceof ApiError ? err.message : 'Unable to save exam.');
    }
  }

  async function handlePublish() {
    setFeedback(null);
    setBusy(true);
    try {
      const result = await api.post<PublishValidationResult>(
        `/api/exams/${id}/publish`,
      );
      if (result.valid) {
        setFeedback({ tone: 'success', message: 'Exam published.' });
      } else {
        setFeedback({
          tone: 'error',
          message: 'The exam could not be published.',
          issues: result.issues.map((issue) => issue.message),
        });
      }
      setReloadKey((key) => key + 1);
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err instanceof ApiError ? err.message : 'Unable to publish exam.',
      });
    } finally {
      setBusy(false);
    }
  }

  const handleArchive = async () => {
    if (!window.confirm(`Archive "${exam.title}"?`)) {
      return;
    }
    setFeedback(null);
    try {
      await api.post(`/api/exams/${id}/archive`);
      setFeedback({ tone: 'success', message: 'Exam archived.' });
      setReloadKey((key) => key + 1);
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err instanceof ApiError ? err.message : 'Unable to archive exam.',
      });
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete "${exam.title}"? This cannot be undone.`)) {
      return;
    }
    try {
      await api.delete(`/api/exams/${id}`);
      router.push('/exams');
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err instanceof ApiError ? err.message : 'Unable to delete exam.',
      });
    }
  };

  return (
    <div>
      <PageHeader
        title={exam.title}
        description={`${exam.courseCode} — ${exam.courseTitle}`}
        actions={
          <div className="flex items-center gap-2">
            <ExamStatusBadge status={exam.status} />
            {exam.status === 'DRAFT' ? (
              <Button onClick={handlePublish} disabled={busy}>
                {busy ? 'Publishing…' : 'Publish'}
              </Button>
            ) : null}
            {exam.status === 'PUBLISHED' ? (
              <Button variant="outline" onClick={handleArchive}>
                Archive
              </Button>
            ) : null}
            {exam.status === 'DRAFT' ? (
              <Button variant="ghost" className="text-red-600 hover:bg-red-50" onClick={handleDelete}>
                Delete
              </Button>
            ) : null}
          </div>
        }
      />

      {exam.canvasUrl ? (
        <p className="mb-4 max-w-3xl text-xs text-slate-500">
          Safe Exam Browser opens the Canvas quiz at{' '}
          <code className="rounded bg-slate-100 px-1">{exam.canvasUrl}</code>
        </p>
      ) : null}

      {feedback ? (
        <div className="mb-4 max-w-3xl">
          <Alert tone={feedback.tone} title={feedback.message}>
            {feedback.issues && feedback.issues.length > 0 ? (
              <ul className="mt-1 list-inside list-disc space-y-1">
                {feedback.issues.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </ul>
            ) : null}
          </Alert>
        </div>
      ) : null}

      <Card className="max-w-3xl">
        <CardContent className="pt-6">
          <ExamForm
            courses={courseOptions}
            presets={presets}
            initial={initial}
            lockCourse
            submitLabel="Save changes"
            onSubmit={handleUpdate}
          />
        </CardContent>
      </Card>
    </div>
  );
}
