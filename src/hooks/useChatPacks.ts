import { useEffect, useState } from 'react';
import { get, set } from 'idb-keyval';
import { imageType, validateFile } from '../lib/roomFiles';

interface Pack { id: string; name: string; files: File[] }

export function useChatPacks(userId: string) {
  const key = `report-packs:${userId}`;
  const historyKey = `report-icons:${userId}`;
  const [packs, setPacks] = useState<Pack[]>([]);
  const [recent, setRecent] = useState<string[]>(() => {
    try {
      const list = JSON.parse(localStorage.getItem(historyKey) || '[]');
      return Array.isArray(list) ? list.filter(id => typeof id === 'string') : [];
    } catch { return []; }
  });
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    get<Pack[]>(key).then(value => {
      if (active) { setPacks(value ?? []); setBusy(false); }
    }).catch(() => { if (active) setError('Không mở được kho sticker trên máy.'); });
    return () => { active = false; };
  }, [key]);

  const remember = (id: string) => {
    const list = [id, ...recent.filter(item => item !== id)].slice(0, 32);
    setRecent(list);
    try { localStorage.setItem(historyKey, JSON.stringify(list)); }
    catch { setError('Chỉ lưu mục gần đây trong phiên này.'); }
  };
  const add = async (files: File[], name: string) => {
    if (!files.length || busy) return;
    if (files.some(file => !imageType(file.type) || validateFile(file.size))) {
      setError('Chọn ảnh hợp lệ, tối đa 25 MB mỗi ảnh.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const pack = { id: crypto.randomUUID(), name: name.trim() || `Bộ ${packs.length + 1}`, files };
      const next = [...packs, pack];
      await set(key, next);
      setPacks(next);
      return pack.id;
    } catch { setError('Không lưu được bộ sticker. Kiểm tra dung lượng trình duyệt.'); }
    finally { setBusy(false); }
  };
  return { packs, recent, remember, busy, error, add };
}
