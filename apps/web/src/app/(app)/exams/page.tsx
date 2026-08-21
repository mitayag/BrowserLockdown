'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ExamStatusBadge } from '@/components/exams/status-badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { Select } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  EXAM_STATUSES,
  EXAM_STATUS_LABELS,
  type CourseSelectOption,
  type ExamStatus,
  type ExamSummary,
  type Paginated,
} from '@/lib/types';
import { useFetch } from '@/lib/use-fetch';
import { formatDate } from '@/lib/utils';

const PAGE_SIZE = 15;

export default function ExamsPage() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [courseId, setCourseId] = useState('');
  const [status, setStatus] = useState<ExamStatus | ''>('');

  const { data: courses } = useFetch<CourseSelectOption[]>(
    () => api.get<CourseSelectOption[]>('/api/courses/select'),
    [],
  );
  const { data, loading, error } = useFetch<Paginated<ExamSummary>>(
    () => {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(PAGE_SIZE),
      });
      if (search) params.set('search', search);
      if (courseId) params.set('courseId', courseId);
      if (status) params.set('status', status);
      return api.get<Paginated<ExamSummary>>(`/api/exams?${params.toString()}`);
    },
    [page, search, courseId, status],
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

  return (
    <div>
      <PageHeader
        title="Exams"
        description="Configure and manage protected exams."
        actions={
          <Link href="/exams/new">
            <Button>New exam</Button>
          </Link>
        }
      />

      <Card>
        <CardHeader className="flex-col items-start gap-3 sm:flex-row sm:items-end">
          <CardTitle>Exams</CardTitle>
          <form
            className="grid w-full gap-2 sm:flex sm:flex-row"
            onSubmit={(event) => {
              event.preventDefault();
              setPage(1);
              setSearch(searchInput.trim());
            }}
          >
            <div className="sm:w-56">
              <Label htmlFor="exam-search" className="sr-only">
                Search exams
              </Label>
              <Input
                id="exam-search"
                placeholder="Search by title…"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
              />
            </div>
            <div className="sm:w-48">
              <Label htmlFor="exam-course-filter" className="sr-only">
                Filter by course
              </Label>
              <Select
                id="exam-course-filter"
                value={courseId}
                onChange={(event) => {
                  setPage(1);
                  setCourseId(event.target.value);
                }}
              >
                <option value="">All courses</option>
                {(courses ?? []).map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.code} — {course.title}
                  </option>
                ))}
              </Select>
            </div>
            <div className="sm:w-40">
              <Label htmlFor="exam-status-filter" className="sr-only">
                Filter by status
              </Label>
              <Select
                id="exam-status-filter"
                value={status}
                onChange={(event) => {
                  setPage(1);
                  setStatus(event.target.value as ExamStatus | '');
                }}
              >
                <option value="">All statuses</option>
                {EXAM_STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {EXAM_STATUS_LABELS[value]}
                  </option>
                ))}
              </Select>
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
            <Alert tone="error" title="Unable to load exams">
              {error}
            </Alert>
          ) : !data || data.items.length === 0 ? (
            <EmptyState
              title="No exams found"
              description="Create an exam to configure lockdown policies."
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                      <th className="py-2 pr-4 font-medium">Title</th>
                      <th className="py-2 pr-4 font-medium">Course</th>
                      <th className="py-2 pr-4 font-medium">Policy</th>
                      <th className="py-2 pr-4 font-medium">Status</th>
                      <th className="py-2 font-medium">Created</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.items.map((exam) => (
                      <tr key={exam.id}>
                        <td className="py-3 pr-4 font-medium text-slate-800">
                          <Link
                            href={`/exams/${exam.id}`}
                            className="hover:text-brand-700 hover:underline"
                          >
                            {exam.title}
                          </Link>
                        </td>
                        <td className="py-3 pr-4 text-slate-600">
                          {exam.courseCode} — {exam.courseTitle}
                        </td>
                        <td className="py-3 pr-4 text-slate-500">
                          {exam.policyName ?? 'None'}
                        </td>
                        <td className="py-3 pr-4">
                          <ExamStatusBadge status={exam.status} />
                        </td>
                        <td className="py-3 text-slate-500">
                          {formatDate(exam.createdAt)}
                        </td>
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
