'use client';

import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { ExamLaunchResult, ExamSummary } from '@/lib/types';
import { useFetch } from '@/lib/use-fetch';

export default function StudentExamsPage() {
  const { user } = useAuth();
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);
  const [launchingId, setLaunchingId] = useState<string | null>(null);
  const [checkingId, setCheckingId] = useState<string | null>(null);

  const { data, loading, error } = useFetch<ExamSummary[]>(
    () => api.get<ExamSummary[]>('/api/exams/available'),
    [],
  );

  if (!user || user.role !== 'STUDENT') {
    return (
      <div className="max-w-xl">
        <Alert tone="error" title="Access denied">
          This page is for students only.
        </Alert>
      </div>
    );
  }

  async function checkDevice(exam: ExamSummary) {
    setCheckingId(exam.id);
    setFeedback(null);
    try {
      const link = await api.post<{ token: string; url: string }>(
        `/api/exams/${exam.id}/readiness-link`,
      );
      window.location.assign(link.url);
      setFeedback({
        tone: 'success',
        message:
          'Device check requested. If nothing opened, install/register the BrowserLockdown device-check agent.',
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        message:
          err instanceof ApiError ? err.message : 'Unable to start device check.',
      });
    } finally {
      setCheckingId(null);
    }
  }

  async function launch(exam: ExamSummary) {
    setLaunchingId(exam.id);
    setFeedback(null);
    try {
      const result = await api.post<ExamLaunchResult>(
        `/api/exams/${exam.id}/launch`,
      );
      const blob = new Blob([result.sebConfig], {
        type: 'application/octet-stream',
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `exam-${exam.id}.seb`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setFeedback({
        tone: 'success',
        message:
          'SEB config downloaded. Open it in Safe Exam Browser to start the exam.',
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err instanceof ApiError ? err.message : 'Unable to launch exam.',
      });
    } finally {
      setLaunchingId(null);
    }
  }

  return (
    <div>
      <PageHeader
        title="Available Exams"
        description="Exams you can take in Safe Exam Browser."
      />

      {feedback ? (
        <div className="mb-4 max-w-2xl">
          <Alert tone={feedback.tone}>{feedback.message}</Alert>
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Published exams</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-12">
              <Spinner className="h-6 w-6" />
            </div>
          ) : error ? (
            <Alert tone="error" title="Unable to load exams">
              {error}
            </Alert>
          ) : !data || data.length === 0 ? (
            <EmptyState
              title="No exams available"
              description="No published exams are available right now."
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.map((exam) => (
                <li
                  key={exam.id}
                  className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-medium text-slate-800">{exam.title}</p>
                    <p className="text-sm text-slate-500">
                      {exam.courseCode} — {exam.courseTitle}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <Badge tone="brand">{exam.policyName ?? 'No policy'}</Badge>
                      {exam.canvasUrl ? (
                        <Badge tone="info">Canvas quiz</Badge>
                      ) : null}
                      {exam.deviceCheckRequired ? (
                        <Badge tone="warning">Device check required</Badge>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {exam.deviceCheckRequired ? (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={checkingId === exam.id}
                        onClick={() => checkDevice(exam)}
                      >
                        {checkingId === exam.id ? 'Checking…' : 'Check device'}
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      disabled={launchingId === exam.id}
                      onClick={() => launch(exam)}
                    >
                      {launchingId === exam.id ? 'Preparing…' : 'Launch'}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <p className="mt-4 text-xs text-slate-400">
        Launching downloads a Safe Exam Browser config. Open the downloaded
        <code className="mx-1 rounded bg-slate-100 px-1">.seb</code>
        file to enter the locked-down exam environment.
      </p>
    </div>
  );
}
