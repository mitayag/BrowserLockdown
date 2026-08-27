'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Alert } from '@/components/ui/alert';
import { Badge, type Tone } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { Select } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  EXAM_SESSION_STATUS_LABELS,
  type ExamSessionStatus,
  type MonitoringSessionSummary,
  type SessionConnectivity,
} from '@/lib/types';
import { useFetch } from '@/lib/use-fetch';
import { formatDate } from '@/lib/utils';

function connectivityTone(value: SessionConnectivity): Tone {
  switch (value) {
    case 'connected':
      return 'success';
    case 'stale':
      return 'warning';
    case 'no_monitoring':
      return 'info';
    default:
      return 'neutral';
  }
}

function connectivityLabel(value: SessionConnectivity): string {
  switch (value) {
    case 'connected':
      return 'Connected';
    case 'stale':
      return 'Stale';
    case 'ended':
      return 'Ended';
    case 'no_monitoring':
      return 'No monitoring';
  }
}

function statusTone(status: ExamSessionStatus): Tone {
  switch (status) {
    case 'STARTED':
      return 'success';
    case 'SUBMITTED':
      return 'info';
    case 'ABORTED':
      return 'danger';
    default:
      return 'neutral';
  }
}

export default function MonitoringPage() {
  const { user } = useAuth();
  const [status, setStatus] = useState<ExamSessionStatus | ''>('');
  const [staleOnly, setStaleOnly] = useState(false);

  const { data, loading, error, reload } = useFetch<MonitoringSessionSummary[]>(
    () => {
      const params = new URLSearchParams();
      if (status) params.set('status', status);
      if (staleOnly) params.set('stale', 'true');
      const qs = params.toString();
      return api.get<MonitoringSessionSummary[]>(
        `/api/monitoring/sessions${qs ? `?${qs}` : ''}`,
      );
    },
    [status, staleOnly],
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
        title="Monitoring"
        description="Live examination sessions and incident review."
        actions={
          <div className="flex items-center gap-2">
            <Select
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as ExamSessionStatus | '')
              }
              className="w-40"
            >
              <option value="">All statuses</option>
              <option value="STARTED">In progress</option>
              <option value="PENDING">Pending</option>
              <option value="SUBMITTED">Submitted</option>
              <option value="ABORTED">Aborted</option>
            </Select>
            <Button
              variant={staleOnly ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setStaleOnly((value) => !value)}
            >
              Stale only
            </Button>
            <Button variant="ghost" size="sm" onClick={reload}>
              Refresh
            </Button>
          </div>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Sessions</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-12">
              <Spinner className="h-6 w-6" />
            </div>
          ) : error ? (
            <Alert tone="error" title="Unable to load sessions">
              {error}
            </Alert>
          ) : !data || data.length === 0 ? (
            <EmptyState
              title="No sessions"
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
                    <th className="py-2 pr-4 font-medium">Connectivity</th>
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
                        <Badge tone={statusTone(session.status)}>
                          {EXAM_SESSION_STATUS_LABELS[session.status]}
                        </Badge>
                      </td>
                      <td className="py-3 pr-4">
                        <Badge tone={connectivityTone(session.connectivity)}>
                          {connectivityLabel(session.connectivity)}
                        </Badge>
                      </td>
                      <td className="py-3 pr-4">
                        {session.openIncidentCount > 0 ? (
                          <Badge tone="danger">
                            {session.openIncidentCount} open
                          </Badge>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 text-right">
                        <Link
                          href={`/monitoring/${session.id}`}
                          className="text-sm font-medium text-brand-700 hover:underline"
                        >
                          View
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
