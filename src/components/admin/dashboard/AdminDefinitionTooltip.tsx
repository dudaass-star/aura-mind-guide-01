import type { ReactNode } from 'react';
import { CircleHelp } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

export function AdminDefinitionTooltip({ title, children }: { title: string; children: ReactNode }) {
  return <Popover>
    <PopoverTrigger asChild>
      <button type="button" className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring" aria-label={`Como ${title} é calculado`}>
        <CircleHelp className="h-4 w-4" aria-hidden="true" />
      </button>
    </PopoverTrigger>
    <PopoverContent side="bottom" align="start" className="max-w-xs text-sm font-normal leading-relaxed">
      {children}
    </PopoverContent>
  </Popover>;
}
