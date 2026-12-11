import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Button } from '@/components/ui/button';

export function AdminDetails({ title, children, defaultOpen = false, onOpenChange }: { title: string; children: ReactNode; defaultOpen?: boolean; onOpenChange?: (open: boolean) => void }) {
  return <Collapsible onOpenChange={onOpenChange} defaultOpen={defaultOpen} className="rounded-lg border bg-card">
    <CollapsibleTrigger asChild><Button variant="ghost" className="group h-auto w-full flex-wrap justify-between gap-2 whitespace-normal px-4 py-3 text-left text-sm font-medium"><span className="min-w-0 break-words">{title}</span><ChevronDown className="h-4 w-4 transition-transform group-data-[state=open]:rotate-180" /></Button></CollapsibleTrigger>
    <CollapsibleContent className="border-t px-4 py-4">{children}</CollapsibleContent>
  </Collapsible>;
}
