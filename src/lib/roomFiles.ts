export const imageType = (mime?: string | null) => /^image\/(png|jpeg|gif|webp|avif|bmp)$/i.test(mime ?? '');
export const fileSize = (size: number) => size < 1024 ? size + ' B'
  : size < 1048576 ? Math.ceil(size / 1024) + ' KB' : (size / 1048576).toFixed(1) + ' MB';

export function validateFile(size: number) {
  if (!size) return 'Tệp trống.';
  if (size > 25 * 1024 * 1024) return 'Tệp vượt quá 25 MB.';
  return null;
}

export function swipeToReply(dx: number, dy: number) {
  return Math.abs(dx) >= 60 && Math.abs(dx) > Math.abs(dy) * 2;
}
