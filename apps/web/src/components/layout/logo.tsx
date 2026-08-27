import { cn } from '@/lib/utils';

export function LogoMark({ className }: { className?: string }) {
  return (
    <img
      src="/soclogo.png"
      alt=""
      className={cn('h-9 w-9 object-contain', className)}
      aria-hidden="true"
    />
  );
}

export function BrandLockup({ className }: { className?: string }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <LogoMark />
      <div className="leading-tight">
        <p className="text-sm font-semibold tracking-tight text-slate-900">
          ExamGuard
        </p>
        <p className="text-[11px] font-medium uppercase tracking-widest text-gold-dark">
          HAU Secure Exam
        </p>
      </div>
    </div>
  );
}
