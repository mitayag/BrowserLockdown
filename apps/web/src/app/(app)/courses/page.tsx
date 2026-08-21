'use client';

import { useState } from 'react';
import Link from 'next/link';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { Spinner } from '@/components/ui/spinner';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { CourseSummary, Paginated } from '@/lib/types';
import { useFetch } from '@/lib/use-fetch';
import { formatDate } from '@/lib/utils';

const PAGE_SIZE = 12;

export default function CoursesPage() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [showCreate, setShowCreate] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);

  const { data, loading, error } = useFetch<Paginated<CourseSummary>>(
    () => {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(PAGE_SIZE),
      });
      if (search) {
        params.set('search', search);
      }
      return api.get<Paginated<CourseSummary>>(`/api/courses?${params.toString()}`);
    },
    [page, search, reloadKey],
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

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setFeedback(null);
    try {
      await api.post('/api/courses', {
        code: String(form.get('code') ?? ''),
        title: String(form.get('title') ?? ''),
        description: String(form.get('description') ?? '') || undefined,
        term: String(form.get('term') ?? '') || undefined,
      });
      setShowCreate(false);
      setFeedback({ tone: 'success', message: 'Course created.' });
      setReloadKey((key) => key + 1);
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err instanceof ApiError ? err.message : 'Unable to create course.',
      });
    }
  }

  return (
    <div>
      <PageHeader
        title="Courses"
        description={isAdmin ? 'Manage the course catalog.' : 'Courses assigned to you.'}
        actions={
          isAdmin ? (
            <Button onClick={() => setShowCreate((value) => !value)}>
              {showCreate ? 'Close' : 'New course'}
            </Button>
          ) : null
        }
      />

      {feedback ? (
        <div className="mb-4 max-w-xl">
          <Alert tone={feedback.tone}>{feedback.message}</Alert>
        </div>
      ) : null}

      {showCreate ? (
        <Card className="mb-6 max-w-2xl">
          <CardHeader>
            <CardTitle>Create course</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="space-y-4" noValidate>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="course-code">Course code</Label>
                  <Input id="course-code" name="code" required minLength={2} maxLength={32} />
                </div>
                <div>
                  <Label htmlFor="course-title">Title</Label>
                  <Input id="course-title" name="title" required minLength={2} maxLength={200} />
                </div>
              </div>
              <div>
                <Label htmlFor="course-term">Term (optional)</Label>
                <Input id="course-term" name="term" placeholder="e.g. AY 2026-2027, 1st Semester" />
              </div>
              <div>
                <Label htmlFor="course-description">Description (optional)</Label>
                <Input id="course-description" name="description" />
              </div>
              <div className="flex gap-2">
                <Button type="submit">Create course</Button>
                <Button type="button" variant="ghost" onClick={() => setShowCreate(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader className="flex-col items-start gap-3 sm:flex-row sm:items-end">
          <CardTitle>Course catalog</CardTitle>
          <form
            className="flex w-full gap-2 sm:w-auto"
            onSubmit={(event) => {
              event.preventDefault();
              setPage(1);
              setSearch(searchInput.trim());
            }}
          >
            <div className="sm:w-56">
              <Label htmlFor="course-search" className="sr-only">
                Search courses
              </Label>
              <Input
                id="course-search"
                placeholder="Search code or title…"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
              />
            </div>
            <Button type="submit" variant="secondary">
              Search
            </Button>
          </form>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-12">
              <Spinner className="h-6 w-6" />
            </div>
          ) : error ? (
            <Alert tone="error" title="Unable to load courses">
              {error}
            </Alert>
          ) : !data || data.items.length === 0 ? (
            <EmptyState
              title="No courses found"
              description={
                isAdmin
                  ? 'Create a course to get started.'
                  : 'No courses have been assigned to you yet.'
              }
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                      <th className="py-2 pr-4 font-medium">Code</th>
                      <th className="py-2 pr-4 font-medium">Title</th>
                      <th className="py-2 pr-4 font-medium">Term</th>
                      <th className="py-2 pr-4 font-medium">Instructors</th>
                      <th className="py-2 pr-4 font-medium">Exams</th>
                      <th className="py-2 pr-4 font-medium">Status</th>
                      <th className="py-2 font-medium">Created</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.items.map((course) => (
                      <tr key={course.id}>
                        <td className="py-3 pr-4 font-medium text-brand-700">
                          <Link href={`/courses/${course.id}`} className="hover:underline">
                            {course.code}
                          </Link>
                        </td>
                        <td className="py-3 pr-4 text-slate-800">{course.title}</td>
                        <td className="py-3 pr-4 text-slate-500">{course.term ?? '—'}</td>
                        <td className="py-3 pr-4 text-slate-600">{course.instructorCount}</td>
                        <td className="py-3 pr-4 text-slate-600">{course.examCount}</td>
                        <td className="py-3 pr-4">
                          <Badge tone={course.isActive ? 'success' : 'neutral'}>
                            {course.isActive ? 'Active' : 'Archived'}
                          </Badge>
                        </td>
                        <td className="py-3 text-slate-500">{formatDate(course.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={data.page}
                pageSize={data.pageSize}
                total={data.total}
                onPage={setPage}
              />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
