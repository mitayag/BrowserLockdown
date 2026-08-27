'use client';

import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Lti11ConfigStatus, LtiConfigStatus } from '@/lib/types';
import { useFetch } from '@/lib/use-fetch';

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 py-2 sm:flex-row sm:items-baseline sm:justify-between">
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="text-sm font-medium text-slate-800">{value}</dd>
    </div>
  );
}

function BooleanFlag({ value }: { value: boolean }) {
  return (
    <Badge tone={value ? 'success' : 'warning'}>
      {value ? 'Configured' : 'Not configured'}
    </Badge>
  );
}

export default function CanvasIntegrationPage() {
  const { user } = useAuth();
  const { data, loading, error } = useFetch<LtiConfigStatus>(
    () => api.get<LtiConfigStatus>('/api/lti/config'),
    [],
  );
  const { data: lti11 } = useFetch<Lti11ConfigStatus>(
    () => api.get<Lti11ConfigStatus>('/api/lti11/config'),
    [],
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
        title="Canvas Integration"
        description="LTI 1.3 and LTI 1.1 (legacy) configuration and Canvas registration details."
      />

      {loading ? (
        <div className="flex justify-center py-16">
          <Spinner className="h-6 w-6" />
        </div>
      ) : error || !data ? (
        <div className="max-w-xl">
          <Alert tone="error" title="Unable to load Canvas configuration">
            {error ?? 'No configuration data received.'}
          </Alert>
        </div>
      ) : (
        <div className="max-w-3xl space-y-6">
          {lti11 ? (
            <Card>
              <CardHeader>
                <CardTitle>LTI 1.1 (legacy)</CardTitle>
                <BooleanFlag value={lti11.configured} />
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                {!lti11.configured ? (
                  <Alert tone="warning" title="LTI 1.1 is not configured">
                    Set the environment variables and restart the API. Missing:{' '}
                    {lti11.missing.join(', ')}.
                  </Alert>
                ) : (
                  <Alert tone="success" title="LTI 1.1 is configured" />
                )}
                <div className="divide-y divide-slate-100">
                  <Row label="Consumer key" value={lti11.consumerKey ?? '—'} />
                  <Row
                    label="Shared secret"
                    value={<BooleanFlag value={lti11.hasSharedSecret} />}
                  />
                  <Row label="Launch URL" value={<code>{lti11.launchUrl}</code>} />
                </div>
                <p className="text-slate-600">
                  In Canvas, add this tool via <strong>Settings → Apps → + App →
                  Manual Entry</strong> (LTI 1.1) using the consumer key, shared
                  secret (from your <code>.env</code>), and launch URL above.
                </p>
              </CardContent>
            </Card>
          ) : null}

          {!data.configured ? (
            <Alert tone="warning" title="Canvas integration is not configured">
              Set the required environment variables on the API service and
              restart it. Missing: {data.missing.join(', ')}.
            </Alert>
          ) : (
            <Alert tone="success" title="Canvas integration is configured">
              LTI 1.3 launches can be validated against Canvas.
            </Alert>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Platform connection</CardTitle>
              <BooleanFlag value={data.configured} />
            </CardHeader>
            <CardContent className="divide-y divide-slate-100">
              <Row label="Issuer" value={data.issuer ?? '—'} />
              <Row
                label="Client ID"
                value={data.clientIdPresent ? 'Present' : 'Missing'}
              />
              <Row label="Deployment ID" value={data.deploymentId ?? '—'} />
              <Row label="OIDC login URL" value={data.authLoginUrl ?? '—'} />
              <Row
                label="Token URL (LTI Advantage)"
                value={data.authTokenUrl ?? '—'}
              />
              <Row label="JWKS URL" value={data.jwksUrl ?? '—'} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Tool keys</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-slate-100">
              <Row label="Private key (PEM)" value={<BooleanFlag value={data.hasPrivateKey} />} />
              <Row label="Public key (PEM)" value={<BooleanFlag value={data.hasPublicKey} />} />
              <Row label="Public key KID" value={data.toolPublicJwk?.kid ?? '—'} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Canvas registration</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <p className="text-slate-600">
                Register the tool in Canvas as an <strong>LTI 1.3</strong> developer
                key and point the following URLs at this deployment.
              </p>
              <div className="space-y-2">
                <Row label="OIDC login URL" value={<code>{data.loginUrl}</code>} />
                <Row label="Launch / redirect URL" value={<code>{data.launchUrl}</code>} />
              </div>
              {data.toolPublicJwk ? (
                <div className="rounded-lg bg-slate-50 p-3">
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Tool public JWK (for the developer key)
                  </p>
                  <pre className="overflow-x-auto text-xs text-slate-700">
                    {JSON.stringify(data.toolPublicJwk, null, 2)}
                  </pre>
                </div>
              ) : (
                <p className="text-slate-500">
                  No public key is configured (APP_PUBLIC_KEY). A key pair is only
                  required for LTI Advantage services (Names &amp; Roles, Line Items),
                  which are deferred to a later phase.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
