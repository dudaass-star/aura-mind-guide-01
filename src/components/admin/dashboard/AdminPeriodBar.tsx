import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function AdminPeriodBar({ sticky, children }: { sticky: boolean; children: ReactNode }) {
  return <div className={cn(sticky ? 'sticky top-12 z-10 -mx-4 space-y-2 border-b bg-background/95 px-4 py-3 font-admin backdrop-blur supports-[backdrop-filter]:bg-background/90' : 'space-y-4')}>{children}</div>;
}
