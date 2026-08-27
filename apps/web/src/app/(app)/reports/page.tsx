'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Alert } from '@/components/ui/alert';
import { Badge, type Tone } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { Select } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  EXAM_SESSION_STATUS_LABELS,
  INCIDENT_SEVERITIES,
  INCIDENT_SEVERITY_LABELS,
  type ExamSessionStatus,
  type IncidentSeverity,
  type MonitoringSessionSummary,
} from '@/lib/types';
import { useFetch } from '@/lib/use-fetch';
import { formatDate } from '@/lib/utils';

function severityTone(severity: IncidentSeverity | null): Tone {
  switch (severity) {
    case 'CRITICAL':
      return 'danger';
    case 'WARNING':
      return 'warning';
    case 'INFO':
      return 'info';
    default:
      return 'neutral';
  }
}

export default function ReportsPage() {
  const { user } = useAuth();
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [severity, setSeverity] = useState<IncidentSeverity | ''>('');
  const [status, setStatus] = useState<ExamSessionStatus | ''>('');

  const { data, loading, error } = useFetch<MonitoringSessionSummary[]>(
    () => {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (severity) params.set('severity', severity);
      if (status) params.set('status', status);
      const qs = params.toString();
      return api.get<MonitoringSessionSummary[]>(
        `/api/monitoring/sessions${qs ? `?${qs}` : ''}`,
      );
    },
    [search, severity, status],
  );

  if (!user || !['ADMIN', 'FACULTY', 'PROCTOR'].includes(user.role)) {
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
        title="Reports"
        description="Incident review across examination sessions."
      />

      <Card>
        <CardHeader className="flex-col items-start gap-3 lg:flex-row lg:items-end">
          <CardTitle>Session reports</CardTitle>
          <form
            className="flex w-full flex-col gap-2 sm:flex-row sm:items-end"
            onSubmit={(event) => {
              event.preventDefault();
              setSearch(searchInput.trim());
            }}
          >
            <div className="sm:w-64">
              <Label htmlFor="report-search" className="sr-only">
                Search
              </Label>
              <Input
                id="report-search"
                placeholder="Search student, email, or exam…"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
              />
            </div>
            <div className="sm:w-40">
              <Label htmlFor="report-severity" className="sr-only">
                Severity
              </Label>
              <Select
                id="report-severity"
                value={severity}
                onChange={(event) =>
                  setSeverity(event.target.value as IncidentSeverity | '')
                }
              >
                <option value="">All severities</option>
                {INCIDENT_SEVERITIES.map((value) => (
                  <option key={value} value={value}>
                    {INCIDENT_SEVERITY_LABELS[value]}
                  </option>
                ))}
              </Select>
            </div>
            <div className="sm:w-40">
              <Label htmlFor="report-status" className="sr-only">
                Status
              </Label>
              <Select
                id="report-status"
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as ExamSessionStatus | '')
                }
              >
                <option value="">All statuses</option>
                <option value="STARTED">In progress</option>
                <option value="SUBMITTED">Submitted</option>
                <option value="ABORTED">Aborted</option>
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
            <Alert tone="error" title="Unable to load reports">
              {error}
            </Alert>
          ) : !data || data.length === 0 ? (
            <EmptyState
              title="No sessions found"
              description="No examination sessions match the current filters."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                    <th className="py-2 pr-4 font-medium">Student</th>
                    <th className="py-2 pr-4 font-medium">Exam</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 pr-4 font-medium">Incidents</th>
                    <th className="py-2 font-medium"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.map((session) => (
                    <tr key={session.id}>
                      <td className="py-3 pr-4">
                        <p className="font-medium text-slate-800">
                          {session.studentName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {session.studentEmail}
                        </p>
                      </td>
                      <td className="py-3 pr-4">
                        <p className="text-slate-800">{session.examTitle}</p>
                        <p className="text-xs text-slate-500">
                          {session.courseCode} — {session.courseTitle}
                        </p>
                      </td>
                      <td className="py-3 pr-4">
                        <Badge tone="neutral">
                          {EXAM_SESSION_STATUS_LABELS[session.status]}
                        </Badge>
                      </td>
                      <td className="py-3 pr-4">
                        {session.maxIncidentSeverity ? (
                          <Badge tone={severityTone(session.maxIncidentSeverity)}>
                            {INCIDENT_SEVERITY_LABELS[session.maxIncidentSeverity]}{' '}
                            ({session.openIncidentCount} open)
                          </Badge>
                        ) : (
                          <span className="text-slate-400">
                            {session.incidentCount > 0
                              ? `${session.incidentCount} resolved`
                              : 'No incidents'}
                          </span>
                        )}
                      </td>
                      <td className="py-3 text-right">
                        <Link
                          href={`/monitoring/${session.id}`}
                          className="text-sm font-medium text-brand-700 hover:underline"
                        >
                          View report
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
