import * as Popover from '@radix-ui/react-popover';
import { LayoutGrid } from 'lucide-react';
import { apps } from '../../../apps/portal/catalog.js';

export function HeaderAppSwitcher({ current = 'CRM' }: { current?: string }) {
  return (
    <Popover.Root>
      <Popover.Trigger aria-label="Ứng dụng" className="cursor-pointer rounded-lg p-2 text-ink-muted hover:text-accent data-[state=open]:bg-surface data-[state=open]:text-accent">
        <LayoutGrid className="size-4" aria-hidden="true" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content aria-label="Chuyển ứng dụng" align="end" sideOffset={6} collisionPadding={8}
          className="z-50 max-h-[var(--radix-popover-content-available-height)] overflow-y-auto rounded-xl border border-line bg-panel p-1 text-sm text-ink shadow-md">
          {apps.filter(app => app.name !== current).map(({ id, name }) => (
            <a key={id} href={`https://${id}.felixhome.tech/`}
              className="block rounded-lg px-3 py-2.5 hover:bg-surface focus-visible:bg-surface focus-visible:text-accent focus-visible:outline-none">
              {name}
            </a>
          ))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
