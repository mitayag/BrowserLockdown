import { cn } from '@/lib/utils';

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      className={cn('h-9 w-9', className)}
      aria-hidden="true"
    >
      <path
        d="M20 2l14 5v11c0 8.5-6 15.5-14 20-8-4.5-14-11.5-14-20V7l14-5z"
        fill="#7A1E3C"
      />
      <path
        d="M20 5.5l11 4v9.3c0 7.2-4.7 13.2-11 17.2-6.3-4-11-10-11-17.2V9.5l11-4z"
        fill="none"
        stroke="#C9A227"
        strokeWidth="1.4"
      />
      <text
        x="20"
        y="26.5"
        textAnchor="middle"
        fontFamily="ui-sans-serif, system-ui, sans-serif"
        fontWeight="700"
        fontSize="15"
        fill="#FFFFFF"
      >
        B
      </text>
    </svg>
  );
}

export function BrandLockup({ className }: { className?: string }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <LogoMark />
      <div className="leading-tight">
        <p className="text-sm font-semibold tracking-tight text-slate-900">
          BrowserLockdown
        </p>
        <p className="text-[11px] font-medium uppercase tracking-widest text-gold-dark">
          HAU Secure Exam
        </p>
      </div>
    </div>
  );
}
