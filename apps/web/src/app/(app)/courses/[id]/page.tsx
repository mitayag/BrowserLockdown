'use client';

import { use, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ExamStatusBadge } from '@/components/exams/status-badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type {
  CourseDetail,
  CourseInstructorRef,
  CurrentUser,
  ExamSummary,
} from '@/lib/types';
import { useFetch } from '@/lib/use-fetch';

export default function CourseDetailPage({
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
  } | null>(null);

  const { data: course, loading, error } = useFetch<CourseDetail>(
    () => api.get<CourseDetail>(`/api/courses/${id}`),
    [id, reloadKey],
  );
  const { data: exams } = useFetch<ExamSummary[]>(
    () => api.get<ExamSummary[]>(`/api/exams?courseId=${id}&pageSize=100`),
    [id, reloadKey],
  );
  const { data: faculty } = useFetch<CurrentUser[]>(
    () =>
      user?.role === 'ADMIN'
        ? api.get<CurrentUser[]>('/api/users?role=FACULTY&pageSize=100')
        : Promise.resolve([]),
    [user?.role, reloadKey],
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

  async function saveInstructors(instructorIds: string[]) {
    setFeedback(null);
    try {
      await api.put(`/api/courses/${id}/instructors`, { instructorIds });
      setFeedback({ tone: 'success', message: 'Instructors updated.' });
      setReloadKey((key) => key + 1);
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err instanceof ApiError ? err.message : 'Unable to update instructors.',
      });
    }
  }

  async function archiveCourse() {
    if (!course || !window.confirm(`Archive ${course.code} — ${course.title}?`)) {
      return;
    }
    try {
      await api.delete(`/api/courses/${id}`);
      setFeedback({ tone: 'success', message: 'Course archived.' });
      setReloadKey((key) => key + 1);
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err instanceof ApiError ? err.message : 'Unable to archive course.',
      });
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Spinner className="h-7 w-7" />
      </div>
    );
  }

  if (error || !course) {
    return (
      <div className="max-w-xl">
        <Alert tone="error" title="Unable to load course">
          {error ?? 'Course not found.'}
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

  const selected = new Set(course.instructors.map((instructor) => instructor.id));

  function toggleInstructor(instructor: CourseInstructorRef) {
    const next = new Set(selected);
    if (next.has(instructor.id)) {
      next.delete(instructor.id);
    } else {
      next.add(instructor.id);
    }
    void saveInstructors(Array.from(next));
  }

  return (
    <div>
      <PageHeader
        title={`${course.code} — ${course.title}`}
        description={course.term ?? 'Course detail'}
        actions={
          isAdmin ? (
            <div className="flex gap-2">
              <Link href={`/exams/new?courseId=${course.id}`}>
                <Button>New exam</Button>
              </Link>
              {course.isActive ? (
                <Button variant="outline" onClick={archiveCourse}>
                  Archive course
                </Button>
              ) : null}
            </div>
          ) : (
            <Link href={`/exams/new?courseId=${course.id}`}>
              <Button>New exam</Button>
            </Link>
          )
        }
      />

      {feedback ? (
        <div className="mb-4 max-w-xl">
          <Alert tone={feedback.tone}>{feedback.message}</Alert>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Exams</CardTitle>
              <Badge tone={course.isActive ? 'success' : 'neutral'}>
                {course.isActive ? 'Active' : 'Archived'}
              </Badge>
            </CardHeader>
            <CardContent>
              {!exams || exams.length === 0 ? (
                <EmptyState
                  title="No exams yet"
                  description="Create an exam for this course."
                />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {exams.map((exam) => (
                    <li
                      key={exam.id}
                      className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <Link
                          href={`/exams/${exam.id}`}
                          className="font-medium text-slate-800 hover:text-brand-700 hover:underline"
                        >
                          {exam.title}
                        </Link>
                        <p className="text-xs text-slate-400">
                          Policy: {exam.policyName ?? 'None'}
                        </p>
                      </div>
                      <ExamStatusBadge status={exam.status} />
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-3 text-sm">
                <div>
                  <dt className="text-slate-500">Code</dt>
                  <dd className="font-medium text-slate-900">{course.code}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Term</dt>
                  <dd className="font-medium text-slate-900">{course.term ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Description</dt>
                  <dd className="text-slate-700">{course.description ?? '—'}</dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Instructors</CardTitle>
            </CardHeader>
            <CardContent>
              {course.instructors.length === 0 ? (
                <p className="text-sm text-slate-500">No instructors assigned.</p>
              ) : (
                <ul className="space-y-2">
                  {course.instructors.map((instructor) => (
                    <li key={instructor.id} className="text-sm">
                      <span className="font-medium text-slate-800">
                        {instructor.fullName}
                      </span>
                      <span className="block text-xs text-slate-400">
                        {instructor.email}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              {isAdmin ? (
                <div className="mt-4 border-t border-slate-100 pt-4">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Assign faculty
                  </p>
                  {!faculty || faculty.length === 0 ? (
                    <p className="text-sm text-slate-500">No faculty users exist yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {faculty.map((person) => (
                        <label key={person.id} className="flex items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            className="h-4 w-4 rounded border-slate-300 text-brand-700 focus:ring-brand-600"
                            checked={selected.has(person.id)}
                            onChange={() =>
                              toggleInstructor({
                                id: person.id,
                                fullName: person.fullName,
                                email: person.email,
                              })
                            }
                          />
                          <span>{person.fullName}</span>
                          <span className="text-xs text-slate-400">{person.email}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
