import { useEffect, useState } from 'react';
import { getRoomFile } from '../lib/api/roomFiles';
import type { RoomMessage } from '../lib/reportChat';
import { imageType } from '../lib/roomFiles';

export function usePreviewUrl(file?: File) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!file || !imageType(file.type)) return;
    const src = URL.createObjectURL(file);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [file]);
  return url;
}

export function useRoomFile(row: RoomMessage) {
  const [file, setFile] = useState<File>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const url = usePreviewUrl(file);
  const { id, file_name, file_type } = row;

  useEffect(() => {
    if (!imageType(file_type)) return;
    const controller = new AbortController();
    getRoomFile({ id, file_name, file_type }, controller.signal).then(setFile).catch(reason => {
      if (!controller.signal.aborted) setError(reason.message);
    });
    return () => controller.abort();
  }, [id, file_name, file_type]);

  const download = async () => {
    setBusy(true);
    setError('');
    try {
      const data = await getRoomFile(row);
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([data], { type: 'application/octet-stream' }));
      link.download = data.name;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(false);
    }
  };
  return { url, error, busy, download };
}
