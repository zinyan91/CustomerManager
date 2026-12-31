import { useEffect, useRef } from 'react';
import { MessagesSquare, Paperclip, RefreshCw, Send, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useReportChat } from '../../hooks/useReportChat';
import { messageLimit } from '../../lib/reportChat';
import { ChatPicker } from './ChatPicker';
import { PendingFile } from './RoomFile';
import { RoomMessageList } from './RoomMessageList';
import { Button } from '../ui/Button';
import { LoadingState } from '../ui/FeedbackStates';

export function ReportChat() {
  const { user } = useAuth();
  return user ? <Room key={user.id} userId={user.id} /> : null;
}

function Room({ userId }: { userId: string }) {
  const chat = useReportChat();
  const { attach, sending, setDraft } = chat;
  const picker = useRef<HTMLInputElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const paste = (event: ClipboardEvent) => {
      if (!event.clipboardData || event.defaultPrevented || sending || document.querySelector('[role="dialog"]')) return;
      if (event.clipboardData.files.length) {
        event.preventDefault();
        attach(Array.from(event.clipboardData.files));
        input.current?.focus();
      } else if (!(event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLInputElement)) {
        const text = event.clipboardData.getData('text/plain');
        if (!text) return;
        event.preventDefault();
        setDraft(value => (value + text).slice(0, messageLimit));
        input.current?.focus();
      }
    };
    document.addEventListener('paste', paste);
    return () => document.removeEventListener('paste', paste);
  }, [attach, sending, setDraft]);

  return <section className="flex h-[calc(100dvh-56px)] min-h-64 flex-col bg-surface text-ink" aria-label="Chat nội bộ">
    <div className="flex items-center gap-3 px-4 sm:px-6 py-3 border-b border-line bg-panel">
      <MessagesSquare size={21} className="text-accent" />
      <h1 className="flex-1 text-lg font-semibold">Chat nội bộ</h1>
      <Button variant="ghost" aria-label="Làm mới hội thoại" onClick={chat.refresh}>
        <RefreshCw size={17} />
      </Button>
    </div>
    {chat.error && <p role="alert" className="text-sm text-neg p-3">{chat.error}</p>}
    {chat.loading ? <div className="flex-1"><LoadingState /></div> : chat.messages.length ?
      <RoomMessageList react={chat.react} rows={chat.messages} remove={chat.remove} userId={userId} older={chat.older} more={chat.more} paging={chat.paging}
        reply={row => { chat.setReply(row); input.current?.focus(); }} />
      : <div className="flex-1 grid place-items-center text-ink-muted text-sm">{!chat.error && 'Chưa có tin nhắn'}</div>}
    <form className="bg-panel border-t border-line p-3 sm:p-4" onSubmit={e => { e.preventDefault(); void chat.send(); }}>
      <div className="max-w-4xl mx-auto">
        {chat.sendError && <p role="alert" className="text-sm text-neg pb-2">{chat.sendError}</p>}
        {chat.files.length > 0 && <div className="flex gap-2 overflow-x-auto mb-2">
          {chat.files.map((file, i) => <PendingFile key={file.name + file.lastModified + i} file={file}
            busy={chat.sending} remove={() => chat.removeFile(i)} />)}
        </div>}
        {chat.reply && <div className="mb-2 flex items-center gap-3 border-l-2 border-accent pl-3 text-sm">
          <div className="min-w-0 flex-1">
            <strong>{chat.reply.sender_name}</strong>
            <p className="truncate text-ink-muted">{chat.reply.body}</p>
          </div>
          <Button type="button" variant="ghost" aria-label="Hủy trả lời" onClick={() => chat.setReply(null)}><X size={16} /></Button>
        </div>}
        <div className="flex gap-2 items-end">
          <input type="file" multiple hidden ref={picker} aria-label="Tệp đính kèm"
            onChange={event => {
              chat.attach(Array.from(event.currentTarget.files ?? []));
              event.currentTarget.value = '';
              input.current?.focus();
            }} />
          <Button type="button" className="size-11 shrink-0" variant="ghost" disabled={chat.sending}
            onClick={() => picker.current?.click()} aria-label="Đính kèm tệp hoặc ảnh"><Paperclip size={20} /></Button>
          <ChatPicker userId={userId} disabled={sending || chat.loading} send={chat.send} insert={icon => {
            const field = input.current!;
            const start = field.selectionStart;
            const next = field.value.slice(0, start) + icon + field.value.slice(field.selectionEnd);
            if (next.length > messageLimit) return false;
            setDraft(next);
            requestAnimationFrame(() => {
              field.focus();
              field.setSelectionRange(start + icon.length, start + icon.length);
            });
            return true;
          }} />
          <textarea ref={input} aria-label="Tin nhắn" placeholder="Nhập tin nhắn" rows={1} maxLength={messageLimit}
            className="min-w-0 flex-1 resize-none field-sizing-content max-h-36 min-h-11 rounded-xl border border-line bg-surface px-4 py-2.5 text-base focus:outline-accent"
            value={chat.draft} readOnly={chat.sending} onChange={e => chat.setDraft(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void chat.send();
              }
            }} />
          <Button type="submit" loading={chat.sending} className="min-h-11" disabled={chat.loading || (!chat.draft.trim() && !chat.files.length) || chat.sending} aria-label="Gửi">
            <span className="flex items-center gap-2"><Send size={17} /><span className="hidden sm:inline">Gửi</span></span>
          </Button>
        </div>
      </div>
    </form>
  </section>;
}
