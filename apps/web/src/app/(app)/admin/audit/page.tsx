'use client';

import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { Select } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  AUDIT_CATEGORIES,
  type AuditCategory,
  type AuditLogEntry,
  type Paginated,
} from '@/lib/types';
import { useFetch } from '@/lib/use-fetch';
import { formatDate } from '@/lib/utils';

const PAGE_SIZE = 20;

function categoryTone(category: AuditCategory) {
  switch (category) {
    case 'AUTH':
      return 'info';
    case 'USER':
      return 'brand';
    case 'SETTINGS':
      return 'warning';
    case 'SYSTEM':
      return 'neutral';
    default:
      return 'neutral';
  }
}

export default function AuditPage() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState<AuditCategory | ''>('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');

  const { data, loading, error } = useFetch<Paginated<AuditLogEntry>>(
    () => {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(PAGE_SIZE),
      });
      if (category) {
        params.set('category', category);
      }
      if (search) {
        params.set('search', search);
      }
      return api.get<Paginated<AuditLogEntry>>(
        `/api/audit-logs?${params.toString()}`,
      );
    },
    [page, category, search],
  );

  if (user?.role !== 'ADMIN') {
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
        title="Audit Log"
        description="Administrative and security events."
      />

      <Card>
        <CardHeader className="flex-col items-start gap-3 sm:flex-row sm:items-end">
          <CardTitle>Events</CardTitle>
          <form
            className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row"
            onSubmit={(event) => {
              event.preventDefault();
              setPage(1);
              setSearch(searchInput.trim());
            }}
          >
            <div className="sm:w-56">
              <Label htmlFor="audit-search" className="sr-only">
                Search events
              </Label>
              <Input
                id="audit-search"
                placeholder="Search action or actor…"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
              />
            </div>
            <div className="sm:w-40">
              <Label htmlFor="audit-category" className="sr-only">
                Filter by category
              </Label>
              <Select
                id="audit-category"
                value={category}
                onChange={(event) => {
                  setPage(1);
                  setCategory(event.target.value as AuditCategory | '');
                }}
              >
                <option value="">All categories</option>
                {AUDIT_CATEGORIES.map((value) => (
                  <option key={value} value={value}>
                    {value}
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
            <Alert tone="error" title="Unable to load audit log">
              {error}
            </Alert>
          ) : !data || data.items.length === 0 ? (
            <EmptyState
              title="No events found"
              description="Audit events are recorded as actions are performed."
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                      <th className="py-2 pr-4 font-medium">When</th>
                      <th className="py-2 pr-4 font-medium">Actor</th>
                      <th className="py-2 pr-4 font-medium">Category</th>
                      <th className="py-2 font-medium">Event</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.items.map((entry) => (
                      <tr key={entry.id}>
                        <td className="py-3 pr-4 whitespace-nowrap text-slate-500">
                          {formatDate(entry.createdAt)}
                        </td>
                        <td className="py-3 pr-4 text-slate-700">
                          {entry.actorName ?? entry.actorEmail ?? 'System'}
                        </td>
                        <td className="py-3 pr-4">
                          <Badge tone={categoryTone(entry.category)}>
                            {entry.category}
                          </Badge>
                        </td>
                        <td className="py-3 text-slate-700">
                          {entry.summary ?? entry.action}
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
