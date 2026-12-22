import { useEffect, useState } from 'react';
import { felixGreeting } from '../lib/felixGreeting';

export function useFelixGreeting() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: number;
    function sync() {
      window.clearTimeout(timer);
      const current = new Date();
      setNow(current);
      timer = window.setTimeout(sync, 60000 - current.getTime() % 60000);
    }
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);
  return felixGreeting(now);
}
