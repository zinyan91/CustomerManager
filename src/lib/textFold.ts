/** Bỏ dấu tiếng Việt, đ/Đ thành d/D, giữ nguyên hoa thường. */
export function stripDiacritics(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
}

/** Bỏ dấu và chuyển chữ thường, dùng để so khớp không phân biệt dấu. */
export function foldVi(text: string): string {
  return stripDiacritics(text).toLowerCase();
}

/** Khóa tìm kiếm: bỏ dấu, chữ thường, gộp khoảng trắng, cắt hai đầu. */
export function foldSearch(text?: string | null): string {
  if (!text) return '';
  return foldVi(text).replace(/\s+/g, ' ').trim();
}
