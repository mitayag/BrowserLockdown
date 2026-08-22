'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { LogoMark } from '@/components/layout/logo';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { api, ApiError } from '@/lib/api';
import type { ExamSessionContext } from '@/lib/types';
import { formatDuration } from '@/lib/utils';

type ScreenState = 'loading' | 'error' | 'active' | 'submitted' | 'aborted';

function ExamScreen() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [context, setContext] = useState<ExamSessionContext | null>(null);
  const [state, setState] = useState<ScreenState>('loading');
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [connected, setConnected] = useState(true);
  const heartbeatTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  // Load the exam session context.
  useEffect(() => {
    if (!token) {
      setError('Missing launch token.');
      setState('error');
      return;
    }
    api
      .get<ExamSessionContext>(`/api/session/current?token=${encodeURIComponent(token)}`)
      .then((ctx) => {
        setContext(ctx);
        if (ctx.session.status === 'SUBMITTED') setState('submitted');
        else if (ctx.session.status === 'ABORTED') setState('aborted');
        else setState('active');
      })
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : 'Unable to load the exam.');
        setState('error');
      });
  }, [token]);

  // Tick the clock every second.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Heartbeat every 15 seconds while the exam is active.
  useEffect(() => {
    if (state !== 'active' || !context) {
      return;
    }
    const beat = () => {
      api
        .post('/api/session/heartbeat', { token })
        .then(() => setConnected(true))
        .catch(() => setConnected(false));
    };
    beat();
    heartbeatTimer.current = setInterval(beat, 15000);
    return () => {
      if (heartbeatTimer.current) clearInterval(heartbeatTimer.current);
    };
  }, [state, context, token]);

  // Report focus loss (window hidden) as a policy event.
  useEffect(() => {
    if (state !== 'active' || !context) {
      return;
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        void api
          .post('/api/session/event', {
            token,
            type: 'FOCUS_LOST',
            message: 'Window hidden',
          })
          .catch(() => undefined);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [state, context, token]);

  async function submit() {
    if (!token) return;
    try {
      await api.post('/api/session/submit', { token });
      setState('submitted');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to submit.');
    }
  }

  async function exit() {
    if (!token) return;
    if (!window.confirm('Exit the exam? This will end your session.')) return;
    try {
      await api.post('/api/session/abort', { token });
    } catch {
      // ignore; still show the aborted state locally
    }
    setState('aborted');
  }

  if (state === 'loading') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 text-slate-500">
        <Spinner className="h-7 w-7" />
        <p className="text-sm">Preparing exam…</p>
      </div>
    );
  }

  if (state === 'error') {
    return (
      <div className="flex min-h-screen items-center justify-center px-6">
        <div className="max-w-md rounded-xl border border-red-200 bg-red-50 p-6 text-center">
          <p className="font-semibold text-red-800">Unable to start exam</p>
          <p className="mt-1 text-sm text-red-700">{error}</p>
        </div>
      </div>
    );
  }

  if (state === 'submitted' || state === 'aborted') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
        <LogoMark className="h-10 w-10" />
        <h1 className="mt-4 text-xl font-semibold text-slate-900">
          {state === 'submitted' ? 'Exam submitted' : 'Exam ended'}
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          You may now close Safe Exam Browser.
        </p>
      </div>
    );
  }

  const startedAt = context?.session.startedAt
    ? new Date(context.session.startedAt).getTime()
    : Date.now();
  const duration = context?.exam.durationMinutes ?? null;
  const timerLabel = duration ? 'Time remaining' : 'Elapsed';
  const timerValue = duration
    ? formatDuration(startedAt + duration * 60000 - now)
    : formatDuration(now - startedAt);

  return (
    <main className="min-h-screen bg-slate-50 px-6 py-8">
      <header className="mx-auto flex max-w-3xl items-center justify-between">
        <div className="flex items-center gap-2.5">
          <LogoMark />
          <div className="leading-tight">
            <p className="text-sm font-semibold text-slate-900">BrowserLockdown</p>
            <p className="text-[11px] font-medium uppercase tracking-widest text-gold-dark">
              Secure Exam
            </p>
          </div>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 text-xs font-medium ${
            connected ? 'text-emerald-700' : 'text-amber-700'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              connected ? 'bg-emerald-500' : 'bg-amber-500'
            }`}
          />
          {connected ? 'Connected' : 'Reconnecting…'}
        </span>
      </header>

      <div className="mx-auto mt-10 max-w-3xl">
        <p className="text-sm font-medium text-brand-700">
          {context?.exam.courseCode} — {context?.exam.courseTitle}
        </p>
        <h1 className="mt-1 text-2xl font-semibold text-slate-900">
          {context?.exam.title}
        </h1>

        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 text-center shadow-card">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            {timerLabel}
          </p>
          <p className="mt-1 font-mono text-4xl font-semibold text-slate-900">
            {timerValue}
          </p>
        </div>

        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-card">
          <h2 className="text-sm font-semibold text-slate-900">
            Examination content
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            Assessment content is delivered by Canvas in a later phase. This
            prototype verifies the secured session, timer, heartbeat, and
            submission flow.
          </p>
        </div>

        {context?.exam.policy ? (
          <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-semibold">Active policy: {context.exam.policy.name}</p>
            <p className="mt-1 text-xs">
              {context.exam.policy.restrictExternalNavigation
                ? 'External navigation is blocked. '
                : ''}
              {context.exam.policy.restrictCopyPaste
                ? 'Copy/paste is restricted. '
                : ''}
              {context.exam.policy.restrictScreenCapture
                ? 'Screen capture is restricted. '
                : ''}
            </p>
          </div>
        ) : null}

        <div className="mt-8 flex items-center justify-between">
          <Button variant="ghost" className="text-red-600 hover:bg-red-50" onClick={exit}>
            Exit exam
          </Button>
          <Button onClick={submit}>Submit exam</Button>
        </div>
      </div>
    </main>
  );
}

export default function ExamPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <Spinner className="h-7 w-7" />
        </div>
      }
    >
      <ExamScreen />
    </Suspense>
  );
}
