interface ServiceEntry {
  name: string;
  url: string;
}

const SERVICES: ServiceEntry[] = [
  { name: 'Web (this application)', url: 'http://localhost:3002' },
  { name: 'API health endpoint', url: 'http://localhost:4000/api/health' },
  { name: 'MinIO Console', url: 'http://localhost:9001' },
];

export default function HomePage(): React.ReactElement {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-6 py-16">
      <header className="mb-10">
        <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
          Development environment
        </span>
        <h1 className="mt-4 text-4xl font-bold tracking-tight text-slate-900">
          Secure Exam &amp; Proctoring Platform
        </h1>
        <p className="mt-3 text-lg text-slate-600">
          A secure examination and remote proctoring platform that integrates
          with Canvas LMS (LTI 1.3) and Safe Exam Browser.
        </p>
      </header>

      <section>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Services
        </h2>
        <ul className="mt-3 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
          {SERVICES.map((service) => (
            <li
              key={service.name}
              className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <span className="font-medium text-slate-800">{service.name}</span>
              <code className="text-sm text-slate-500">{service.url}</code>
            </li>
          ))}
        </ul>
      </section>

      <footer className="mt-10 text-sm text-slate-500">
        Phase 0 &mdash; Repository and Development Environment. See{' '}
        <code className="rounded bg-slate-100 px-1 py-0.5">README.md</code> for
        setup and verification steps.
      </footer>
    </main>
  );
}
