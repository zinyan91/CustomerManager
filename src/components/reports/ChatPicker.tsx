import { useRef, useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Smile } from 'lucide-react';
import { useChatPacks } from '../../hooks/useChatPacks';
import { usePreviewUrl } from '../../hooks/useRoomFile';

const emoji = Array.from('😀😃😄😁😆😅😂🤣😊😇🙂🙃😉😍🥰😘😋😜🤪🤗🤭🤔🤫😎😐😏😬😴😢😭🥺😮😱😳😓😤😡🤯🥳🤩👍👎👏🙏🤝🙌👌💪👋🤞💖💕💯🔥🎉🎁🌹🌸⭐✅🚀💡📌☕');
emoji.unshift('❤️');

function Preview({ file }: { file: File }) {
  const url = usePreviewUrl(file);
  return url && <img src={url} loading="lazy" className="size-16 object-contain" alt={file.name} />;
}

interface Props {
  userId: string;
  disabled: boolean;
  insert: (icon: string) => boolean;
  send: (file: File) => Promise<boolean>;
}

export function ChatPicker({ userId, disabled, insert, send }: Props) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('Emoji');
  const [name, setName] = useState('');
  const [selected, setSelected] = useState('');
  const [limit, setLimit] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const { packs, recent, remember, busy, error, add } = useChatPacks(userId);
  const current = selected || packs[0]?.id;
  const stickers = new Map<string, File>(packs.flatMap(pack => pack.files.map((file, i) => [`${pack.id}:${i}`, file] as const)));
  const items = tab === 'Emoji' ? emoji : tab === 'Sticker' ? [...stickers.keys()].filter(id => id.startsWith(`${current}:`))
    : recent.filter(id => stickers.has(id) || emoji.includes(id));

  const choose = async (id: string) => {
    const file = stickers.get(id);
    if (!file && !insert(id)) { setLimit(true); return; }
    setLimit(false);
    setOpen(false);
    if (file && !await send(new File([file], `Sticker-${file.name}`, { type: file.type }))) return;
    remember(id);
  };
  return <Popover.Root open={open} onOpenChange={setOpen}>
    <Popover.Trigger disabled={disabled} aria-label="Emoji và sticker" className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-surface data-[state=open]:text-accent"><Smile size={21} /></Popover.Trigger>
    <Popover.Portal><Popover.Content side="top" sideOffset={8} collisionPadding={8} aria-label="Chọn biểu tượng"
      className="z-50 w-80 max-w-[calc(100vw-1rem)] max-h-[var(--radix-popover-content-available-height)] overflow-auto rounded-xl border border-line bg-panel p-2 text-sm text-ink shadow-lg">
      <div className="flex border-b border-line mb-2">
        {['Emoji', 'Sticker', 'Gần đây'].map(label => <button key={label} aria-pressed={tab === label} onClick={() => setTab(label)}
          className="h-10 flex-1 aria-pressed:text-accent aria-pressed:border-b-2 aria-pressed:font-semibold">{label}</button>)}
      </div>
      {tab === 'Sticker' && <>
        <div className="flex gap-2 mb-2">
          <input value={name} maxLength={40} onChange={e => setName(e.target.value)} placeholder="Tên bộ sticker" aria-label="Tên bộ sticker" className="min-w-0 flex-1 bg-surface rounded-lg px-2" />
          <button disabled={busy} className="h-10 text-accent" onClick={() => input.current?.click()}>+ Thêm bộ</button>
          <input hidden multiple type="file" ref={input} aria-label="Chọn ảnh sticker" accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp"
            onChange={async e => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = '';
              const id = await add(files, name);
              if (id) { setSelected(id); setName(''); }
            }} />
        </div>
        <p className="text-xs text-ink-muted">Lưu trên máy này. Chạm sticker để gửi ngay.</p>
        <div className="flex gap-1 overflow-x-auto my-2">{packs.map(pack => <button key={pack.id} aria-pressed={current === pack.id}
          className="shrink-0 rounded-full px-3 py-2 aria-pressed:bg-surface aria-pressed:text-accent" onClick={() => setSelected(pack.id)}>{pack.name}</button>)}</div>
      </>}
      {error && <p role="alert">{error}</p>}
      {limit && <p role="alert">Tin nhắn đã đạt giới hạn ký tự.</p>}
      {!items.length && <p className="p-4 text-center text-ink-muted">{tab === 'Sticker' ? 'Chọn nhiều ảnh tĩnh hoặc động để tạo một bộ.' : 'Chưa có mục gần đây.'}</p>}
      <div className="grid grid-cols-8 max-h-64 overflow-y-auto">
        {items.map(id => {
          const file = stickers.get(id);
          return <button key={id} disabled={disabled} onClick={() => choose(id)} title={file ? `Gửi ${file.name}` : undefined}
            className={`grid place-items-center rounded-lg hover:bg-surface ${file ? 'col-span-2 h-18' : 'h-10 text-xl'}`}>
            {file ? <Preview file={file} /> : id}</button>;
        })}
      </div>
    </Popover.Content></Popover.Portal>
  </Popover.Root>;
}
