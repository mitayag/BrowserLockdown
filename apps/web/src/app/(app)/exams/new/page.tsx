'use client';

import { Suspense, use, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Alert } from '@/components/ui/alert';
import { Card, CardContent } from '@/components/ui/card';
import { ExamForm, type ExamSubmitPayload } from '@/components/exams/exam-form';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type {
  CourseSelectOption,
  ExamDetail,
  ExamPolicy,
  Paginated,
} from '@/lib/types';
import { useFetch } from '@/lib/use-fetch';

function NewExamForm() {
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialCourseId = searchParams.get('courseId') ?? '';
  const [error, setError] = useState<string | null>(null);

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

  const presets = presetPage?.items ?? [];
  const courseOptions = courses ?? [];

  async function handleSubmit(payload: ExamSubmitPayload) {
    setError(null);
    try {
      const exam = await api.post<ExamDetail>('/api/exams', payload);
      router.push(`/exams/${exam.id}`);
    } catch (err) {
      throw new Error(err instanceof ApiError ? err.message : 'Unable to create exam.');
    }
  }

  if (!courses || !presetPage) {
    return (
      <div className="flex justify-center py-24">
        <Spinner className="h-7 w-7" />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="New exam" description="Create a protected exam." />
      {error ? (
        <div className="mb-4 max-w-xl">
          <Alert tone="error">{error}</Alert>
        </div>
      ) : null}
      <Card className="max-w-3xl">
        <CardContent className="pt-6">
          <ExamForm
            courses={courseOptions}
            presets={presets}
            initial={{ courseId: initialCourseId }}
            submitLabel="Create exam"
            onSubmit={handleSubmit}
          />
        </CardContent>
      </Card>
    </div>
  );
}

export default function NewExamPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-24">
          <Spinner className="h-7 w-7" />
        </div>
      }
    >
      <NewExamForm />
    </Suspense>
  );
}
