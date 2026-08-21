'use client';

import { Alert } from '@/components/ui/alert';
import { Badge, roleTone } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { api } from '@/lib/api';
import {
  ROLE_LABELS,
  type DashboardSummary,
  type UserRole,
} from '@/lib/types';
import { useFetch } from '@/lib/use-fetch';
import { formatDate } from '@/lib/utils';

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <Card>
      <CardContent className="pt-5">
        <p className="text-2xl font-semibold text-brand-700">{value}</p>
        <p className="mt-1 text-sm text-slate-500">{label}</p>
      </CardContent>
    </Card>
  );
}

function NonAdminWelcome({ role }: { role: UserRole }) {
  return (
    <Card>
      <CardContent className="pt-5">
        <h2 className="text-lg font-semibold text-slate-900">
          Welcome to BrowserLockdown
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">
          You are signed in as a {ROLE_LABELS[role].toLowerCase()}. Course and
          examination features will be available in upcoming phases.
        </p>
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const { data, loading, error, reload } = useFetch<DashboardSummary>(
    () => api.get<DashboardSummary>('/api/dashboard'),
    [],
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Spinner className="h-7 w-7" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-xl">
        <Alert tone="error" title="Unable to load dashboard">
          {error ?? 'No data received.'}
        </Alert>
        <button
          onClick={reload}
          className="mt-3 text-sm font-medium text-brand-700 hover:underline"
        >
          Try again
        </button>
      </div>
    );
  }

  const isAdmin = data.role === 'ADMIN';

  return (
    <div>
      <PageHeader
        title={`Welcome back, ${data.user.fullName}`}
        description="Overview of the secure examination platform."
        actions={<Badge tone={roleTone(data.role)}>{ROLE_LABELS[data.role]}</Badge>}
      />

      {isAdmin && data.totals ? (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            <StatCard label="Total users" value={data.totals.users} />
            <StatCard label="Active users" value={data.totals.activeUsers} />
            <StatCard label="Administrators" value={data.totals.admins} />
            <StatCard label="Faculty" value={data.totals.faculty} />
            <StatCard label="Proctors" value={data.totals.proctors} />
            <StatCard label="Students" value={data.totals.students} />
          </div>

          <div className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle>Recent activity</CardTitle>
              </CardHeader>
              <CardContent>
                {data.recentAudit.length === 0 ? (
                  <EmptyState
                    title="No activity yet"
                    description="Administrative actions will appear here."
                  />
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {data.recentAudit.map((entry) => (
                      <li
                        key={entry.id}
                        className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <p className="text-sm text-slate-800">
                            {entry.summary ?? entry.action}
                          </p>
                          <p className="text-xs text-slate-400">
                            {entry.actorName ?? entry.actorEmail ?? 'System'} ·{' '}
                            {entry.category}
                          </p>
                        </div>
                        <span className="text-xs text-slate-400">
                          {formatDate(entry.createdAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      ) : (
        <NonAdminWelcome role={data.role} />
      )}
    </div>
  );
}
