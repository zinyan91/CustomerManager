export function printHtmlDoc(html: string, title?: string): boolean {
  if (typeof document === 'undefined') return false;

  const originalTitle = document.title;
  const printTitle = title || 'Bản_In_Chung';

  const frame = document.createElement('iframe');
  frame.setAttribute('title', printTitle);
  frame.setAttribute('aria-hidden', 'true');
  frame.style.position = 'fixed';
  frame.style.right = '100%';
  frame.style.bottom = '0';
  frame.style.width = '210mm';
  frame.style.height = '297mm';
  frame.style.border = '0';
  document.body.appendChild(frame);

  const doc = frame.contentDocument;
  const win = frame.contentWindow;
  if (!doc || !win) {
    frame.remove();
    return false;
  }

  let timer: number;
  const cleanup = () => {
    window.clearTimeout(timer);
    document.title = originalTitle;
    frame.remove();
  };

  doc.open();
  win.addEventListener('load', async () => {
    doc.body.getBoundingClientRect();
    await doc.fonts?.ready;
    if (!frame.isConnected) return;
    document.title = '';
    doc.title = '';
    win.addEventListener('afterprint', cleanup, { once: true });
    timer = window.setTimeout(cleanup, 60_000);
    win.focus();
    win.print();
  }, { once: true });
  doc.write(html);
  doc.close();
  return true;
}
