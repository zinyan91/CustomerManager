import { useLayoutEffect, useRef, useState } from 'react';
import { ArrowDown, Reply } from 'lucide-react';
import { roomDate, roomTime, type RoomMessage } from '../../lib/reportChat';

interface Props {
  rows: RoomMessage[];
  userId: string;
  more: boolean;
  paging: boolean;
  older: () => void;
  reply: (row: RoomMessage) => void;
}

export function RoomMessageList({ rows, userId, more, paging, older, reply }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  const previous = useRef<{ first?: number; last?: number; height: number }>({ height: 0 });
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
              <div className="max-w-[83%] sm:max-w-[72%] min-w-0 [overflow-wrap:anywhere]">
                <div className={`mb-1 flex flex-wrap items-baseline gap-x-2 text-xs text-ink-muted ${own ? 'justify-end' : ''}`}>
                  <span className="font-semibold text-ink">{row.sender_name}</span>
                  <span>{row.sender_role === 'master_admin' ? 'Admin' : 'SRBO'}</span>
                  <time dateTime={row.created_at}>{roomTime(row.created_at)}</time>
                </div>
                <div className={`w-fit rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${own
                  ? 'ml-auto rounded-br-sm bg-accent text-accent-ink'
                  : 'rounded-bl-sm bg-panel border border-line text-ink'}`}>
                  {row.reply_to && <blockquote className="border-l-2 pl-2 mb-2 text-xs">
                    <strong>{row.reply_name}</strong><p className="line-clamp-2">{row.reply_text}</p>
                  </blockquote>}
                  <p className="whitespace-pre-wrap">{row.body}</p>
                </div>
              </div>
              <button className="grid size-10 place-items-center rounded-full text-ink-muted hover:bg-panel hover:text-accent cursor-pointer"
                aria-label={`Trả lời ${row.sender_name}`} onClick={() => reply(row)}><Reply size={17} /></button>
            </div>
          </div>;
        })}
      </div>
    </div>
    {newBelow && <button className="absolute bottom-3 left-1/2 -translate-x-1/2 inline-flex gap-2 items-center bg-panel border border-line rounded-full px-3 py-2 text-sm text-accent shadow"
      onClick={() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }}>
      <ArrowDown size={15} />Tin nhắn mới
    </button>}
  </div>;
}
