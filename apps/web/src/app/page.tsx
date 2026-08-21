import Link from 'next/link';
import { BrandLockup } from '@/components/layout/logo';

export default function HomePage(): React.ReactElement {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6 py-16 text-center">
      <BrandLockup />

      <h1 className="mt-8 max-w-2xl text-3xl font-semibold tracking-tight text-slate-900 text-balance">
        Secure examination and remote proctoring for the institution
      </h1>
      <p className="mt-3 max-w-xl text-slate-600">
        BrowserLockdown integrates with Canvas LMS and Safe Exam Browser to
        deliver protected assessments with monitoring and review.
      </p>

      <div className="mt-8 flex items-center gap-3">
        <Link
          href="/login"
          className="inline-flex h-10 items-center justify-center rounded-lg bg-brand-700 px-5 text-sm font-medium text-white transition-colors hover:bg-brand-800"
        >
          Sign in
        </Link>
        <a
          href="/api/health"
          className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
        >
          Service status
        </a>
      </div>

      <p className="mt-10 text-xs text-slate-400">
        Authorized use only. Activity on this system is monitored and logged.
      </p>
    </main>
  );
}
