import { useEffect, useState } from 'react';
import { watchRoom } from '../lib/api/reportChat';

export function useNewRoomMessages(userId?: string) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    setCount(0);
    if (!userId) return;
    const ids = new Set<number>();
    return watchRoom(row => {
      if (row.sender_id === userId || row.recalled_at) return;
      ids.add(row.id);
      setCount(ids.size);
    }, () => {}, row => {
      if (row.recalled_at && ids.delete(row.id)) setCount(ids.size);
    });
  }, [userId]);
  return userId ? count : 0;
}
