import { getRoomFile } from './api/roomFiles';
import type { RoomMessage } from './reportChat';

async function png(row: RoomMessage) {
  const file = await getRoomFile(row);
  if (file.type === 'image/png') return file;
  const image = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Không thể sao chép ảnh.');
  ctx.drawImage(image, 0, 0);
  image.close();
  return new Promise<Blob>((resolve, reject) => canvas.toBlob(blob =>
    blob ? resolve(blob) : reject(new Error('Không thể sao chép ảnh.')), 'image/png'));
}

export async function copyRoomImage(row: RoomMessage) {
  return navigator.clipboard.write([new ClipboardItem({ 'image/png': png(row) })]);
}
