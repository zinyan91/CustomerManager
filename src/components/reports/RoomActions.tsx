import { useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Check, Copy, Ellipsis, Image, RotateCcw, Trash2 } from 'lucide-react';
import type { RoomMessage } from '../../lib/reportChat';
import { copyRoomImage } from '../../lib/roomClipboard';
import { imageType } from '../../lib/roomFiles';
import { ConfirmDialog } from '../ui/ConfirmDialog';

export type RemoveMessage = (row: RoomMessage, action: 'hide' | 'recall') => void;

export function RoomActions({ row, own, remove }: { row: RoomMessage; own: boolean; remove: RemoveMessage }) {
  const [open, setOpen] = useState(false);
  const [action, setAction] = useState<'hide' | 'recall' | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const item = 'flex w-full cursor-pointer items-center gap-2 min-h-10 px-3 rounded-md hover:bg-surface';
  const copy = async (image = false) => {
    try {
      if (image) await copyRoomImage(row);
      else await navigator.clipboard.writeText(row.body);
      setOpen(false);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  };
  const confirm = (type: 'hide' | 'recall') => { setOpen(false); setAction(type); };
  const recall = action === 'recall';
  const label = recall ? 'Thu hồi' : 'Xóa phía tôi';
  return <>
    <Popover.Root open={open} onOpenChange={next => { setOpen(next); setError(''); }}>
      <Popover.Trigger aria-label={'Thao tác với tin của ' + row.sender_name}
        className="grid size-10 shrink-0 place-items-center cursor-pointer text-ink-muted hover:text-accent">
        {copied ? <Check size={18} /> : <Ellipsis size={18} />}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content side="top" collisionPadding={10} className="z-50 rounded-xl border border-line bg-panel text-ink p-1 text-sm max-w-64">
          {!row.recalled_at && <>
            <button className={item} onClick={() => copy()}><Copy size={16} />{row.body === row.file_name ? 'Sao chép tên tệp' : 'Sao chép'}</button>
            {imageType(row.file_type) && <button className={item} onClick={() => copy(true)}><Image size={16} />Sao chép ảnh</button>}
            {own && <button className={item} onClick={() => confirm('recall')}><RotateCcw size={16} />Thu hồi</button>}
          </>}
          <button className={item + ' text-neg'} onClick={() => confirm('hide')}><Trash2 size={16} />Xóa phía tôi</button>
          {error && <p role="alert" className="text-neg p-2">{error}</p>}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
    {action && <ConfirmDialog open title={label} confirmText={label}
      message={recall ? 'Thu hồi tin nhắn này với mọi người trong phòng?' : 'Chỉ xóa tin nhắn này khỏi lịch sử của bạn?'}
      onCancel={() => setAction(null)} onConfirm={() => { setAction(null); remove(row, action); }} />}
  </>;
}
