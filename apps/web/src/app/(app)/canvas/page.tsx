'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ExamStatusBadge } from '@/components/exams/status-badge';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { CanvasExamContext, ExamLaunchResult } from '@/lib/types';
import { useFetch } from '@/lib/use-fetch';

function CanvasLanding() {
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const examId = searchParams.get('exam') ?? '';
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);
  const [launching, setLaunching] = useState(false);

  const { data, loading, error } = useFetch<CanvasExamContext>(
    () => api.get<CanvasExamContext>(`/api/lti/exams/${examId}`),
    [examId],
  );

  async function launch() {
    if (!data) return;
    setLaunching(true);
    setFeedback(null);
    try {
      const result = await api.post<ExamLaunchResult>(
        `/api/exams/${data.id}/launch`,
      );
      const blob = new Blob([result.sebConfig], {
        type: 'application/octet-stream',
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `exam-${data.id}.seb`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setFeedback({
        tone: 'success',
        message:
          'Safe Exam Browser config downloaded. Open it in Safe Exam Browser to begin.',
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err instanceof ApiError ? err.message : 'Unable to launch exam.',
      });
    } finally {
      setLaunching(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Spinner className="h-7 w-7" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-xl">
        <Alert tone="error" title="Unable to load the Canvas assessment">
          {error ?? 'Assessment not found.'}
        </Alert>
      </div>
    );
  }

  const isInstructor = user?.role === 'ADMIN' || user?.role === 'FACULTY';

  return (
    <div>
      <PageHeader
        title="Canvas assessment"
        description="This assessment was opened from Canvas."
      />

      {feedback ? (
        <div className="mb-4 max-w-2xl">
          <Alert tone={feedback.tone}>{feedback.message}</Alert>
        </div>
      ) : null}

      <Card className="max-w-2xl">
        <CardContent className="space-y-4 pt-6">
          <div>
            <p className="text-sm font-medium text-brand-700">
              {data.courseCode} — {data.courseTitle}
            </p>
            <h2 className="mt-1 text-xl font-semibold text-slate-900">
              {data.title}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ExamStatusBadge status={data.status} />
            {data.canvasCourseId ? (
              <Badge tone="neutral">Canvas course {data.canvasCourseId}</Badge>
            ) : null}
            {data.canvasAssignmentId ? (
              <Badge tone="neutral">
                Canvas assignment {data.canvasAssignmentId}
              </Badge>
            ) : null}
          </div>

          {isInstructor ? (
            <>
              <p className="text-sm text-slate-600">
                BrowserLockdown is linked to this Canvas assessment. Configure
                its security policy and publish it to make it available to
                students.
              </p>
              <div className="flex items-center gap-3">
                <Button onClick={() => router.push(`/exams/${data.id}`)}>
                  Configure exam
                </Button>
                {data.status === 'PUBLISHED' ? (
                  <Badge tone="success">Published</Badge>
                ) : (
                  <Badge tone="warning">Not published</Badge>
                )}
              </div>
            </>
          ) : (
            <>
              <p className="text-sm text-slate-600">
                This assessment is protected by BrowserLockdown. Launch it in
                Safe Exam Browser to begin your secured session.
              </p>
              <Button
                onClick={launch}
                disabled={launching || data.status !== 'PUBLISHED'}
              >
                {launching
                  ? 'Preparing…'
                  : data.status === 'PUBLISHED'
                    ? 'Launch in Safe Exam Browser'
                    : 'Not yet available'}
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function CanvasPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-24">
          <Spinner className="h-7 w-7" />
        </div>
      }
    >
      <CanvasLanding />
    </Suspense>
  );
}
