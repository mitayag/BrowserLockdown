'use client';

import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Badge, roleTone } from '@/components/ui/badge';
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
import { Select } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { UserForm, type UserFormValues } from '@/components/users/user-form';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  ROLE_LABELS,
  USER_ROLES,
  type CurrentUser,
  type Paginated,
  type UserRole,
} from '@/lib/types';
import { useFetch } from '@/lib/use-fetch';
import { formatDate } from '@/lib/utils';

const PAGE_SIZE = 10;

function buildQuery(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      search.set(key, String(value));
    }
  }
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

export default function UsersPage() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | ''>('');
  const [reloadKey, setReloadKey] = useState(0);
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<CurrentUser | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);

  const { data, loading, error } = useFetch<Paginated<CurrentUser>>(
    () =>
      api.get<Paginated<CurrentUser>>(
        `/api/users${buildQuery({
          page,
          pageSize: PAGE_SIZE,
          search,
          role: roleFilter || undefined,
        })}`,
      ),
    [page, search, roleFilter, reloadKey],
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

  function refresh() {
    setReloadKey((key) => key + 1);
  }

  async function handleCreate(values: UserFormValues) {
    try {
      await api.post('/api/users', {
        fullName: values.fullName,
        email: values.email,
        password: values.password,
        role: values.role,
      });
      setShowCreate(false);
      setFeedback({ tone: 'success', message: 'User created.' });
      refresh();
    } catch (err) {
      throw new Error(
        err instanceof ApiError ? err.message : 'Unable to create user.',
      );
    }
  }

  async function handleUpdate(values: UserFormValues) {
    if (!editing) {
      return;
    }
    try {
      const body: Record<string, unknown> = {
        fullName: values.fullName,
        role: values.role,
        isActive: values.isActive,
      };
      if (values.password) {
        body.password = values.password;
      }
      await api.patch(`/api/users/${editing.id}`, body);
      setEditing(null);
      setFeedback({ tone: 'success', message: 'User updated.' });
      refresh();
    } catch (err) {
      throw new Error(
        err instanceof ApiError ? err.message : 'Unable to update user.',
      );
    }
  }

  async function handleDeactivate(target: CurrentUser) {
    if (
      !window.confirm(
        `Deactivate ${target.fullName} (${target.email})? They will no longer be able to sign in.`,
      )
    ) {
      return;
    }
    try {
      await api.delete(`/api/users/${target.id}`);
      setFeedback({ tone: 'success', message: 'User deactivated.' });
      refresh();
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err instanceof ApiError ? err.message : 'Unable to deactivate user.',
      });
    }
  }

  return (
    <div>
      <PageHeader
        title="Users"
        description="Manage platform accounts and roles."
        actions={
          <Button onClick={() => setShowCreate((value) => !value)}>
            {showCreate ? 'Close' : 'New user'}
          </Button>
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
            <CardTitle>Create user</CardTitle>
          </CardHeader>
          <CardContent>
            <UserForm
              mode="create"
              submitLabel="Create user"
              onSubmit={handleCreate}
              onCancel={() => setShowCreate(false)}
            />
          </CardContent>
        </Card>
      ) : null}

      {editing ? (
        <Card className="mb-6 max-w-2xl">
          <CardHeader>
            <CardTitle>Edit user — {editing.email}</CardTitle>
          </CardHeader>
          <CardContent>
            <UserForm
              mode="edit"
              emailLocked
              initial={{
                fullName: editing.fullName,
                email: editing.email,
                role: editing.role,
                isActive: editing.isActive,
                password: '',
              }}
              submitLabel="Save changes"
              onSubmit={handleUpdate}
              onCancel={() => setEditing(null)}
            />
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader className="flex-col items-start gap-3 sm:flex-row sm:items-end">
          <CardTitle>Accounts</CardTitle>
          <form
            className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row"
            onSubmit={(event) => {
              event.preventDefault();
              setPage(1);
              setSearch(searchInput.trim());
            }}
          >
            <div className="sm:w-56">
              <Label htmlFor="search" className="sr-only">
                Search users
              </Label>
              <Input
                id="search"
                placeholder="Search name or email…"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
              />
            </div>
            <div className="sm:w-40">
              <Label htmlFor="role" className="sr-only">
                Filter by role
              </Label>
              <Select
                id="role"
                value={roleFilter}
                onChange={(event) => {
                  setPage(1);
                  setRoleFilter(event.target.value as UserRole | '');
                }}
              >
                <option value="">All roles</option>
                {USER_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {ROLE_LABELS[role]}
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
            <Alert tone="error" title="Unable to load users">
              {error}
            </Alert>
          ) : !data || data.items.length === 0 ? (
            <EmptyState
              title="No users found"
              description="Try adjusting your search or filters."
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                      <th className="py-2 pr-4 font-medium">Name</th>
                      <th className="py-2 pr-4 font-medium">Email</th>
                      <th className="py-2 pr-4 font-medium">Role</th>
                      <th className="py-2 pr-4 font-medium">Status</th>
                      <th className="py-2 pr-4 font-medium">Created</th>
                      <th className="py-2 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.items.map((item) => (
                      <tr key={item.id}>
                        <td className="py-3 pr-4 font-medium text-slate-900">
                          {item.fullName}
                        </td>
                        <td className="py-3 pr-4 text-slate-600">{item.email}</td>
                        <td className="py-3 pr-4">
                          <Badge tone={roleTone(item.role)}>
                            {ROLE_LABELS[item.role]}
                          </Badge>
                        </td>
                        <td className="py-3 pr-4">
                          <Badge tone={item.isActive ? 'success' : 'danger'}>
                            {item.isActive ? 'Active' : 'Disabled'}
                          </Badge>
                        </td>
                        <td className="py-3 pr-4 text-slate-500">
                          {formatDate(item.createdAt)}
                        </td>
                        <td className="py-3">
                          <div className="flex items-center gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setEditing(item);
                                setShowCreate(false);
                              }}
                            >
                              Edit
                            </Button>
                            {item.isActive && item.id !== user.id ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-red-600 hover:bg-red-50"
                                onClick={() => handleDeactivate(item)}
                              >
                                Deactivate
                              </Button>
                            ) : null}
                          </div>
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
