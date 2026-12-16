import * as Popover from '@radix-ui/react-popover';
import { LayoutGrid } from 'lucide-react';
import { apps } from '../../../apps/portal/catalog.js';

const icons = import.meta.glob<string>('../../../apps/portal/art/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
});

export function HeaderAppSwitcher({ current = 'CRM' }: { current?: string }) {
  return (
    <Popover.Root>
      <Popover.Trigger aria-label="Ứng dụng" className="cursor-pointer rounded-lg p-2 text-ink-muted hover:text-accent data-[state=open]:bg-surface data-[state=open]:text-accent">
        <LayoutGrid className="size-4" aria-hidden="true" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content aria-label="Chuyển ứng dụng" align="end" sideOffset={6} collisionPadding={8}
          className="z-50 grid w-80 max-w-[calc(100vw-1rem)] grid-cols-3 gap-1 max-h-[var(--radix-popover-content-available-height)] overflow-y-auto rounded-xl border border-line bg-panel p-2 text-xs font-medium text-ink shadow-md">
          {apps.filter(app => app.name !== current).map(({ id, name }) => (
            <a key={id} href={`https://${id}.felixhome.tech/`}
              className="flex flex-col items-center gap-1 rounded-lg px-1 py-2 text-center leading-4 hover:bg-surface focus-visible:bg-surface focus-visible:text-accent focus-visible:outline-none">
              <img src={icons[`../../../apps/portal/art/${id}.svg`]} alt="" width={56} height={42} />
              <span className="text-balance">{name}</span>
            </a>
          ))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
