import { useState } from 'react';
import { Download, FileText, X } from 'lucide-react';
import { usePreviewUrl, useRoomFile } from '../../hooks/useRoomFile';
import { fileSize } from '../../lib/roomFiles';
import type { RoomMessage } from '../../lib/reportChat';
import { Dialog, DialogContent, DialogTitle } from '../ui/Dialog';

export function PendingFile({ file, remove, busy }: { file: File; remove: () => void; busy: boolean }) {
  const url = usePreviewUrl(file);
  return <div className="flex items-center bg-surface rounded-lg border border-line pl-2 gap-2">
    {url ? <img src={url} alt={file.name} className="size-12 object-contain" /> : <FileText size={18} />}
    <div className="max-w-36 text-xs"><p className="truncate">{file.name}</p><span>{fileSize(file.size)}</span></div>
    <button type="button" disabled={busy} className="grid size-10 place-items-center cursor-pointer"
      aria-label={'Bỏ ' + file.name} onClick={remove}><X size={16} /></button>
  </div>;
}

export function RoomFile({ row }: { row: RoomMessage }) {
  const { url, error, busy, download } = useRoomFile(row);
  const [open, setOpen] = useState(false);
  const name = row.file_name!;
  const sticker = url && name.startsWith('Sticker-');
  return <>
    {url && <button className="block cursor-zoom-in" aria-label={'Xem ảnh ' + name} onClick={() => setOpen(true)}>
      <img src={url} alt={name} className={sticker ? 'size-32 object-contain' : 'max-h-64 rounded-lg object-contain'} />
    </button>}
    {!sticker && <button type="button" className="flex gap-2 items-center min-h-11 text-left w-full cursor-pointer"
      onClick={download} disabled={busy} aria-label={'Tải xuống ' + name}>
      {!url && <FileText size={20} className="shrink-0" />}
      <span className="min-w-0 flex-1"><strong>{name}</strong><span className="block text-xs">{fileSize(row.file_size!)}</span></span>
      <Download size={18} className="shrink-0" />
    </button>}
    {error && <p role="alert">{error}</p>}
    {url && open && <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent size="xl" aria-describedby={undefined}>
        <DialogTitle className="truncate pr-8">{name}</DialogTitle>
        <img src={url} alt={name} className="max-h-[70dvh] w-full object-contain" />
        <button className="py-2 cursor-pointer text-accent" onClick={download} disabled={busy}>Tải xuống</button>
      </DialogContent>
    </Dialog>}
  </>;
}
