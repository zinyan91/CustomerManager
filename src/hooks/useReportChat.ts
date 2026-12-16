import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchRoomPage, sendRoomMessage, watchRoom } from '../lib/api/reportChat';
import { mergeMessages, roomPageSize, type RoomMessage } from '../lib/reportChat';

const messageOf = (e: unknown) => e instanceof Error ? e.message : String(e);

export function useReportChat() {
  const [messages, setMessages] = useState<RoomMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [paging, setPaging] = useState(false);
  const [error, setError] = useState('');
  const [sendError, setSendError] = useState('');
  const [draft, setDraft] = useState('');
  const [reply, setReply] = useState<RoomMessage | null>(null);
  const [sending, setSending] = useState(false);
  const recent = useRef<number | null>(null);
  const request = useRef(0);
  const refresh = useCallback(async () => {
    const version = ++request.current;
    try {
      const latest = await fetchRoomPage();
      if (version !== request.current) return;
      const previous = recent.current;
      const gap = previous !== null && latest.length === roomPageSize && latest.at(-1)!.id > previous;
      if (previous === null || gap || !latest.length) setMore(latest.length === roomPageSize);
      recent.current = latest[0]?.id ?? null;
      setMessages(rows => !latest.length || gap ? mergeMessages([], latest) : mergeMessages(rows, latest));
      setError('');
    } catch (e) {
      if (version === request.current) setError(messageOf(e));
    } finally {
      if (version === request.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const stop = watchRoom(row => {
      setMessages(rows => mergeMessages(rows, [row]));
    }, refresh);
    const timer = window.setInterval(() => { if (!document.hidden) void refresh(); }, 20000);
    window.addEventListener('focus', refresh);
    return () => {
      stop();
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [refresh]);

  const older = async () => {
    if (!messages.length || paging) return;
    setPaging(true);
    try {
      const page = await fetchRoomPage(messages[0].id);
      setMessages(rows => mergeMessages(rows, page));
      setMore(page.length === roomPageSize);
      setError('');
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setPaging(false);
    }
  };

  const send = async () => {
    if (loading || !draft.trim() || sending) return;
    setSending(true);
    setSendError('');
    try {
      const row = await sendRoomMessage(draft.trim(), reply?.id ?? null);
      setMessages(rows => mergeMessages(rows, [row]));
      setDraft('');
      setReply(null);
    } catch (e) {
      setSendError(messageOf(e));
    } finally {
      setSending(false);
    }
  };

  return { messages, loading, more, paging, error, refresh, older, draft, setDraft, reply, setReply, sending, send, sendError };
}
