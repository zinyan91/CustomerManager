import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchRoomPage, reactRoomMessage, sendRoomMessage, watchRoom } from '../lib/api/reportChat';
import { hideRoomMessage, recallRoomMessage, uploadRoomFile } from '../lib/api/roomFiles';
import { validateFile } from '../lib/roomFiles';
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
  const [files, setFiles] = useState<File[]>([]);
  const hidden = useRef(new Set<number>());
  const visible = useCallback((rows: RoomMessage[]) => rows.filter(row => !hidden.current.has(row.id)), []);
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
      setMessages(rows => !latest.length || gap ? mergeMessages([], visible(latest)) : mergeMessages(rows, visible(latest)));
      setError('');
    } catch (e) {
      if (version === request.current) setError(messageOf(e));
    } finally {
      if (version === request.current) setLoading(false);
    }
  }, [visible]);

  const applyUpdate = useCallback((row: RoomMessage) => {
    setMessages(rows => rows.some(item => item.id === row.id) ? mergeMessages(rows, [row])
      : rows.map(item => item.reply_to === row.id && row.recalled_at ? { ...item, reply_text: row.body } : item));
    if (row.recalled_at) setReply(current => current?.id === row.id ? null : current);
  }, []);

  useEffect(() => {
    void refresh();
    const stop = watchRoom(row => {
      setMessages(rows => mergeMessages(rows, visible([row])));
    }, refresh, applyUpdate);
    const timer = window.setInterval(() => { if (!document.hidden) void refresh(); }, 20000);
    window.addEventListener('focus', refresh);
    return () => {
      stop();
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [refresh, applyUpdate, visible]);

  const older = async () => {
    if (!messages.length || paging) return;
    setPaging(true);
    try {
      const page = await fetchRoomPage(messages[0].id);
      setMessages(rows => mergeMessages(rows, visible(page)));
      setMore(page.length === roomPageSize);
      setError('');
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setPaging(false);
    }
  };

  const attach = useCallback((items: File[]) => {
    if (sending) return;
    const invalid = items.map(file => validateFile(file.size)).find(Boolean);
    setSendError(invalid ?? '');
    if (!invalid) setFiles(current => [...current, ...items]);
  }, [sending]);

  const remove = async (row: RoomMessage, action: 'hide' | 'recall') => {
    setSendError('');
    try {
      if (action === 'hide') {
        await hideRoomMessage(row.id);
        hidden.current.add(row.id);
        setMessages(visible);
        setReply(current => current?.id === row.id ? null : current);
        if (messages.length === 1) void refresh();
      } else {
        await recallRoomMessage(row.id);
        applyUpdate({ ...row, body: 'Tin nhắn đã được thu hồi', recalled_at: new Date().toISOString(),
          file_name: null, file_type: null, file_size: null, reply_to: null, reply_text: null, reply_name: null });
      }
    } catch (e) {
      setSendError(messageOf(e));
    }
  };

  const react = async (id: number, icon: string) => {
    setSendError('');
    try {
      const reactions = await reactRoomMessage(id, icon);
      setMessages(rows => rows.map(row => row.id === id && !row.recalled_at ? { ...row, reactions } : row));
    } catch (e) {
      setSendError(messageOf(e));
    }
  };

  const send = async (sticker?: File) => {
    if (loading || (!sticker && !draft.trim() && !files.length) || sending) return false;
    setSending(true);
    setSendError('');
    try {
      const replyId = reply?.id ?? null;
      if (sticker) {
        const row = await uploadRoomFile(sticker, '', replyId);
        setMessages(rows => mergeMessages(rows, [row]));
        setReply(null);
        return true;
      }
      if (!files.length) {
        const row = await sendRoomMessage(draft.trim(), replyId);
        setMessages(rows => mergeMessages(rows, [row]));
      }
      for (const [index, file] of files.entries()) {
        const row = await uploadRoomFile(file, index === 0 ? draft.trim() : '', replyId);
        setMessages(rows => mergeMessages(rows, [row]));
        setFiles(current => current.slice(1));
        setDraft('');
      }
      setDraft('');
      setReply(null);
      return true;
    } catch (e) {
      setSendError(messageOf(e));
      return false;
    } finally {
      setSending(false);
    }
  };

  return { react, messages, loading, more, paging, error, refresh, older, draft, setDraft, reply, setReply, sending, send, sendError,
    attach, files, remove, removeFile: (index: number) => setFiles(current => current.filter((_, i) => i !== index)) };
}
