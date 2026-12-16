import { useEffect, useState } from 'react';
import { watchRoom } from '../lib/api/reportChat';

export function useNewRoomMessages(userId?: string) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    setCount(0);
    if (!userId) return;
    return watchRoom(row => {
      if (row.sender_id !== userId) setCount(n => n + 1);
    }, () => {});
  }, [userId]);
  return userId ? count : 0;
}
