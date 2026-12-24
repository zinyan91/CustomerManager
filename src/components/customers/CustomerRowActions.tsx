import { useRef, useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Archive, ArchiveRestore, ArrowRightLeft, Ellipsis, Eye, Pencil } from 'lucide-react';

interface Props {
  name: string;
  mainLabel: string;
  onMain: () => void;
  onTransfer?: () => void;
  onProfile?: () => void;
  onArchive?: () => void;
  archived: boolean;
  archiving: boolean;
  canEdit: boolean;
}

const control = 'inline-flex h-9 md:h-8 items-center justify-center gap-1.5 rounded-[var(--r-control)] border text-xs font-semibold cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-accent';
const item = 'flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-md px-3 text-left hover:bg-surface focus-visible:bg-surface';

export function CustomerRowActions({ name, mainLabel, onMain, onTransfer, onProfile, onArchive, archived, archiving, canEdit }: Props) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  const moreLabel = `Thao tác khác với ${name}`;
  const ArchiveIcon = archived ? ArchiveRestore : Archive;
  const ProfileIcon = canEdit ? Pencil : Eye;
  return (
    <div className="inline-flex items-center gap-1.5">
      <button type="button" onClick={onTransfer ?? onMain}
        className={`${control} min-w-28 border-accent/25 bg-accent-soft px-2.5 text-accent hover:border-accent`}>
        {onTransfer && <ArrowRightLeft size={14} aria-hidden="true" />}
        <span>{onTransfer ? 'Chuyển giao' : mainLabel}</span>
      </button>
      {(onTransfer || onProfile || onArchive) && (
        <button ref={anchor} type="button" aria-label={moreLabel} aria-expanded={open} aria-haspopup="dialog"
          onClick={() => setOpen(!open)}
          className={`${control} aspect-square border-line bg-panel text-ink-muted hover:bg-surface hover:text-ink`}>
          <Ellipsis size={17} aria-hidden="true" />
        </button>
      )}
      {open && (
        <Popover.Root open onOpenChange={setOpen}>
          <Popover.Anchor virtualRef={anchor} />
          <Popover.Portal>
            <Popover.Content align="end" sideOffset={5} collisionPadding={8} aria-label={moreLabel}
              onInteractOutside={event => { if (anchor.current?.contains(event.target as Node)) event.preventDefault(); }}
              onEscapeKeyDown={() => anchor.current?.focus()}
              className="z-50 min-w-44 rounded-xl border border-line bg-panel p-1 text-sm text-ink shadow-lg">
              {onTransfer && <Popover.Close className={item} onClick={onMain}><Eye size={16} />{mainLabel}</Popover.Close>}
              {onProfile && <Popover.Close className={item} onClick={onProfile}>
                <ProfileIcon size={16} />{canEdit ? 'Sửa hồ sơ' : 'Xem hồ sơ'}
              </Popover.Close>}
              {onArchive && <Popover.Close className={item} disabled={archiving} onClick={onArchive}>
                <ArchiveIcon size={16} />{archived ? 'Bỏ lưu trữ' : 'Lưu trữ hồ sơ'}
              </Popover.Close>}
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      )}
    </div>
  );
}
