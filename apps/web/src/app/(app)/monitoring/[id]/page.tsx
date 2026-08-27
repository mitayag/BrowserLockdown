'use client';

import { use, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Badge, type Tone } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { Select } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  EXAM_SESSION_STATUS_LABELS,
  INCIDENT_SEVERITIES,
  INCIDENT_SEVERITY_LABELS,
  INCIDENT_STATUS_LABELS,
  type IncidentSeverity,
  type IncidentStatus,
  type MonitoringSessionDetail,
  type SessionEventCategory,
} from '@/lib/types';
import { useFetch } from '@/lib/use-fetch';
import { formatDate } from '@/lib/utils';

const CATEGORIES = ['TECHNICAL', 'POLICY', 'PROCTOR_NOTE', 'OTHER'];

function categoryTone(category: SessionEventCategory): Tone {
  switch (category) {
    case 'POLICY':
      return 'warning';
    case 'TECHNICAL':
      return 'info';
    default:
      return 'neutral';
  }
}

function severityTone(severity: IncidentSeverity): Tone {
  switch (severity) {
    case 'CRITICAL':
      return 'danger';
    case 'WARNING':
      return 'warning';
    default:
      return 'info';
  }
}

function statusTone(status: IncidentStatus): Tone {
  switch (status) {
    case 'OPEN':
      return 'danger';
    case 'REVIEWED':
      return 'warning';
    default:
      return 'success';
  }
}

export default function MonitoringSessionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user } = useAuth();
  const { data, loading, error, reload } = useFetch<MonitoringSessionDetail>(
    () => api.get<MonitoringSessionDetail>(`/api/monitoring/sessions/${id}`),
    [id],
  );

  const [severity, setSeverity] = useState<IncidentSeverity>('WARNING');
  const [category, setCategory] = useState('POLICY');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);

  if (!user || !['ADMIN', 'FACULTY', 'PROCTOR'].includes(user.role)) {
    return (
      <div className="max-w-xl">
        <Alert tone="error" title="Access denied">
          You do not have permission to view this page.
        </Alert>
      </div>
    );
  }

  async function addIncident(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      await api.post(`/api/monitoring/sessions/${id}/incidents`, {
        severity,
        category,
        note: note.trim() || undefined,
      });
      setNote('');
      setFeedback({ tone: 'success', message: 'Incident recorded.' });
      reload();
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err instanceof ApiError ? err.message : 'Unable to record incident.',
      });
    } finally {
      setSaving(false);
    }
  }

  async function resolveIncident(incidentId: string) {
    setFeedback(null);
    try {
      await api.patch(`/api/monitoring/incidents/${incidentId}`, {
        status: 'RESOLVED',
      });
      reload();
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err instanceof ApiError ? err.message : 'Unable to resolve incident.',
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

  if (error || !data) {
    return (
      <div className="max-w-xl">
        <Alert tone="error" title="Unable to load session">
          {error ?? 'Session not found.'}
        </Alert>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={`${data.studentName} — ${data.examTitle}`}
        description={`${data.courseCode} — ${data.courseTitle}`}
        actions={
          <Badge tone={data.status === 'STARTED' ? 'success' : 'neutral'}>
            {EXAM_SESSION_STATUS_LABELS[data.status]}
          </Badge>
        }
      />

      {feedback ? (
        <div className="mb-4 max-w-2xl">
          <Alert tone={feedback.tone}>{feedback.message}</Alert>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Session details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p className="text-slate-600">
              Student: <span className="text-slate-900">{data.studentName}</span>{' '}
              ({data.studentEmail})
            </p>
            <p className="text-slate-600">
              Started:{' '}
              <span className="text-slate-900">
                {data.startedAt ? formatDate(data.startedAt) : '—'}
              </span>
            </p>
            <p className="text-slate-600">
              Last heartbeat:{' '}
              <span className="text-slate-900">
                {data.lastHeartbeatAt ? formatDate(data.lastHeartbeatAt) : '—'}
              </span>
            </p>
            <p className="text-slate-600">
              Events: <span className="text-slate-900">{data.eventCount}</span>
            </p>
            <p className="text-slate-600">
              Incidents: <span className="text-slate-900">{data.incidentCount}</span>{' '}
              ({data.openIncidentCount} open)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Add incident</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={addIncident} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="incident-severity">Severity</Label>
                  <Select
                    id="incident-severity"
                    value={severity}
                    onChange={(event) =>
                      setSeverity(event.target.value as IncidentSeverity)
                    }
                  >
                    {INCIDENT_SEVERITIES.map((value) => (
                      <option key={value} value={value}>
                        {INCIDENT_SEVERITY_LABELS[value]}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="incident-category">Category</Label>
                  <Select
                    id="incident-category"
                    value={category}
                    onChange={(event) => setCategory(event.target.value)}
                  >
                    {CATEGORIES.map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
              <div>
                <Label htmlFor="incident-note">Note (optional)</Label>
                <textarea
                  id="incident-note"
                  rows={3}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-1 focus:ring-brand-600"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="What did you observe?"
                />
              </div>
              <Button type="submit" disabled={saving}>
                {saving ? 'Recording…' : 'Record incident'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Incidents</CardTitle>
          </CardHeader>
          <CardContent>
            {data.incidents.length === 0 ? (
              <EmptyState
                title="No incidents"
                description="Flagged issues will appear here."
              />
            ) : (
              <ul className="divide-y divide-slate-100">
                {data.incidents.map((incident) => (
                  <li key={incident.id} className="py-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone={severityTone(incident.severity)}>
                          {INCIDENT_SEVERITY_LABELS[incident.severity]}
                        </Badge>
                        <Badge tone="neutral">{incident.category}</Badge>
                        <Badge tone={statusTone(incident.status)}>
                          {INCIDENT_STATUS_LABELS[incident.status]}
                        </Badge>
                      </div>
                      {incident.status === 'OPEN' ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => resolveIncident(incident.id)}
                        >
                          Resolve
                        </Button>
                      ) : null}
                    </div>
                    {incident.note ? (
                      <p className="mt-1.5 text-sm text-slate-600">{incident.note}</p>
                    ) : null}
                    <p className="mt-1 text-xs text-slate-400">
                      {incident.authorName ?? 'System'} · {formatDate(incident.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Event timeline</CardTitle>
          </CardHeader>
          <CardContent>
            {data.events.length === 0 ? (
              <EmptyState
                title="No events"
                description="Session events (heartbeats, focus loss, errors) will appear here."
              />
            ) : (
              <ul className="divide-y divide-slate-100">
                {data.events.map((event) => (
                  <li key={event.id} className="py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone={categoryTone(event.category)}>
                        {event.type}
                      </Badge>
                      <span className="text-xs text-slate-400">
                        {formatDate(event.occurredAt)}
                      </span>
                    </div>
                    {event.message ? (
                      <p className="mt-1 text-sm text-slate-600">{event.message}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
