'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/layout/app-shell';
import { FullPageSpinner } from '@/components/ui/spinner';
import { useAuth } from '@/lib/auth';

export default function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  if (loading) {
    return <FullPageSpinner label="Loading your session…" />;
  }
  if (!user) {
    return null;
  }

  return <AppShell user={user}>{children}</AppShell>;
}
