import { foldSearch } from '../../textFold';

const formats: Record<string,RegExp> = {
  pdf: /\b(pdf|in)\b/, in: /\b(in|pdf)\b/, docx: /\b(word|docx)\b/,
  xlsx: /\b(excel|xls|xlsx)\b/, png: /\b(anh|png|jpg)\b/,
};

function labelOf(button: HTMLButtonElement) {
  return (button.getAttribute('aria-label') || button.textContent || button.title).trim().replace(/\s+/g,' ');
}

export function availableExports(format: string) {
  const url = location.href;
  const usable = (button: HTMLButtonElement) => button.isConnected && !button.disabled &&
    !button.closest('[aria-label="Trợ lý Felix"],[data-felix-files],[hidden],[aria-hidden="true"],[inert]') &&
    button.getAttribute('aria-disabled') !== 'true' && button.getClientRects().length > 0;
  return Array.from(document.querySelectorAll('button')).flatMap(button => {
    if (!usable(button)) return [];
    const label = labelOf(button);
    const text = foldSearch(label);
    if (!/^(in|xuat|tai|luu dang|excel|pdf|word|png)\b/.test(text) ||
        !formats[format]?.test(text) || /\b(xoa|gui|phat hanh|ky so|nhap)\b/.test(text)) return [];
    return [{ label, run: () => {
      if (location.href !== url || !usable(button) || labelOf(button) !== label)
        throw new Error('Màn hình đã thay đổi. Vui lòng chọn lại lệnh xuất.');
      button.click();
    } }];
  });
}
