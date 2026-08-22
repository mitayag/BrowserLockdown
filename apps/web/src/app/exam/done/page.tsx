import { LogoMark } from '@/components/layout/logo';

export default function ExamDonePage(): React.ReactElement {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <LogoMark className="h-10 w-10" />
      <h1 className="mt-4 text-xl font-semibold text-slate-900">
        Session ended
      </h1>
      <p className="mt-2 max-w-md text-sm text-slate-500">
        Your exam session has ended. You may now close Safe Exam Browser.
      </p>
    </main>
  );
}
