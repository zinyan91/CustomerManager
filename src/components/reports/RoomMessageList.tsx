import { useLayoutEffect, useRef, useState } from 'react';
import { ArrowDown, Reply } from 'lucide-react';
import { RoomActions, type RemoveMessage } from './RoomActions';
import { RoomFile } from './RoomFile';
import { copyRoomImage } from '../../lib/roomClipboard';
import { imageType, swipeToReply } from '../../lib/roomFiles';
import { roomDate, roomTime, type RoomMessage } from '../../lib/reportChat';

import { RoomReactions } from './RoomReactions';
interface Props {
  react: (id: number, icon: string) => Promise<void>;
  rows: RoomMessage[];
  userId: string;
  more: boolean;
  paging: boolean;
  older: () => void;
  remove: RemoveMessage;
  reply: (row: RoomMessage) => void;
}

export function RoomMessageList({ rows, userId, more, paging, older, reply, remove, react }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const swipe = useRef<{ x: number; y: number; id: number } | null>(null);
  const pinned = useRef(true);
  const previous = useRef<{ first?: number; last?: number; height: number }>({ height: 0 });
  const [copyError, setCopyError] = useState('');
  const [newBelow, setNewBelow] = useState(false);
  const first = rows[0]?.id;
  const last = rows.at(-1);
  const mine = last?.sender_id === userId;

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const prev = previous.current;
    if (last?.id !== prev.last) {
      if (pinned.current || mine) {
        el.scrollTop = el.scrollHeight;
        setNewBelow(false);
      } else setNewBelow(true);
    } else if (first !== prev.first) {
      el.scrollTop += el.scrollHeight - prev.height;
    }
    previous.current = { first, last: last?.id, height: el.scrollHeight };
  }, [first, last?.id, mine]);

  return <div className="relative min-h-0 flex-1">
    {copyError && <p role="alert" className="absolute top-0 bg-panel px-4 text-neg">{copyError}</p>}
    <div ref={box} role="log" aria-label="Tin nhắn trong phòng" className="h-full overflow-y-auto [overflow-anchor:none] px-3 sm:px-6 py-4"
      onScroll={e => {
        const el = e.currentTarget;
        pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
        if (pinned.current) setNewBelow(false);
      }}>
      <div className="mx-auto max-w-4xl space-y-3">
        {more && <button className="block mx-auto text-sm text-accent min-h-10 cursor-pointer" disabled={paging} onClick={older}>
          {paging ? 'Đang tải…' : 'Xem tin nhắn trước'}
        </button>}
        {rows.map((row, i) => {
          const own = row.sender_id === userId;
          const day = roomDate(row.created_at);
          return <div key={row.id}>
            {(!i || day !== roomDate(rows[i-1].created_at)) &&
              <div className="text-center text-xs text-ink-muted py-2">{day}</div>}
            <div className={`flex items-end gap-1 ${own ? 'flex-row-reverse' : ''}`}>
              <div className="max-w-[calc(100%-5.5rem)] sm:max-w-[72%] min-w-0 [overflow-wrap:anywhere] touch-pan-y"
                onTouchStart={event => {
                  const touch = event.touches[0];
                  swipe.current = !row.recalled_at && event.touches.length === 1
                    ? { x: touch.clientX, y: touch.clientY, id: row.id } : null;
                }}
                onTouchMove={event => {
                  const start = swipe.current;
                  if (!start) return;
                  const touch = event.touches[0];
                  const dx = touch.clientX - start.x;
                  if (Math.abs(dx) > Math.abs(touch.clientY - start.y) * 2) {
                    event.currentTarget.style.translate = Math.max(-64, Math.min(dx, 64)) + 'px';
                  }
                }}
                onTouchCancel={event => { swipe.current = null; event.currentTarget.style.translate = ''; }}
                onTouchEnd={event => {
                  const start = swipe.current;
                  swipe.current = null;
                  event.currentTarget.style.translate = '';
                  const end = event.changedTouches[0];
                  if (start?.id === row.id && !row.recalled_at && swipeToReply(end.clientX - start.x, end.clientY - start.y)) reply(row);
                }}>
                <div className={`mb-1 flex flex-wrap items-baseline gap-x-2 text-xs text-ink-muted ${own ? 'justify-end' : ''}`}>
                  <span className="font-semibold text-ink">{row.sender_name}</span>
                  <span>{row.sender_role === 'master_admin' ? 'Admin' : 'SRBO'}</span>
                  <time dateTime={row.created_at}>{roomTime(row.created_at)}</time>
                </div>
                <div tabIndex={row.recalled_at ? undefined : 0}
                  onKeyDown={event => {
                    if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'c' ||
                        row.recalled_at || window.getSelection()?.toString()) return;
                    event.preventDefault();
                    setCopyError('');
                    const copy = imageType(row.file_type) ? copyRoomImage(row) : navigator.clipboard.writeText(row.body);
                    void copy.catch(reason => setCopyError(reason.message));
                  }}
                  className={`w-fit focus-visible:outline-accent rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${own
                  ? 'ml-auto rounded-br-sm bg-accent text-accent-ink'
                  : 'rounded-bl-sm bg-panel border border-line text-ink'}`}>
                  {row.reply_to && <blockquote className="border-l-2 pl-2 mb-2 text-xs">
                    <strong>{row.reply_name}</strong><p className="line-clamp-2">{row.reply_text}</p>
                  </blockquote>}
                  {row.file_name && !row.recalled_at && <RoomFile row={row} />}
                  {row.body !== row.file_name && <p className={row.recalled_at ? 'italic' : 'whitespace-pre-wrap'}>{row.body}</p>}
                </div>
                {!row.recalled_at && <RoomReactions own={own} reactions={row.reactions} userId={userId} choose={icon => react(row.id, icon)} />}
              </div>
              {!row.recalled_at && <button className="grid size-10 shrink-0 place-items-center rounded-full text-ink-muted hover:bg-panel hover:text-accent cursor-pointer"
                aria-label={`Trả lời ${row.sender_name}`} onClick={() => reply(row)}><Reply size={17} /></button>}
              <RoomActions row={row} own={own} remove={remove} />
            </div>
          </div>;
        })}
      </div>
    </div>
    {newBelow && <button className="absolute bottom-3 left-1/2 -translate-x-1/2 inline-flex gap-2 items-center bg-panel border border-line rounded-full px-3 py-2 text-sm text-accent"
      onClick={() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }}>
      <ArrowDown size={15} />Tin nhắn mới
    </button>}
  </div>;
}
