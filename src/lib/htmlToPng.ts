export { downloadBlob } from './download';
export const MM_TO_PX = 96 / 25.4;

export const A4_PORTRAIT_PX = { width: 794, height: 1123 };
export const A4_LANDSCAPE_PX = { width: 1123, height: 794 };

export const SHEET_MARGIN_MM = { vertical: 12, horizontal: 15 };

export const SHEET_ROOT_CLASS = 'rate-sheet-root';

export interface PageSize {
  width: number;
  height: number;
}

export interface HtmlToPngOptions {
  styles: string;
  bodyHtml: string;
  page: PageSize;
  scale?: number;
  trimHeight?: boolean;
  background?: string;
}

export function mmToPx(mm: number): number {
  return Math.round(mm * MM_TO_PX);
}

export function contentBox(page: PageSize): PageSize {
  return {
    width: page.width - mmToPx(SHEET_MARGIN_MM.horizontal) * 2,
    height: page.height - mmToPx(SHEET_MARGIN_MM.vertical) * 2,
  };
}

export function fitScale(naturalHeight: number, availableHeight: number): number {
  if (naturalHeight <= 0 || availableHeight <= 0) return 1;
  if (naturalHeight <= availableHeight) return 1;
  return availableHeight / naturalHeight;
}

export function fitSheetToPage(sheet: PageSize, available: PageSize): number {
  return Math.min(fitScale(sheet.width, available.width), fitScale(sheet.height, available.height));
}

export function buildForeignObjectSvg(
  bodyHtml: string, styles: string, page: PageSize, background: string, zoom: number,
  layoutWidth = contentBox(page).width,
): string {
  const padV = mmToPx(SHEET_MARGIN_MM.vertical);
  const padH = mmToPx(SHEET_MARGIN_MM.horizontal);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${page.width}" height="${page.height}" `
    + `viewBox="0 0 ${page.width} ${page.height}">`
    + `<foreignObject x="0" y="0" width="${page.width}" height="${page.height}">`
    + `<div xmlns="http://www.w3.org/1999/xhtml" style="width:${page.width}px;height:${page.height}px;`
    + `background:${background};box-sizing:border-box;padding:${padV}px ${padH}px;overflow:hidden;">`
    + `<style>${styles}</style>`
    + `<div class="${SHEET_ROOT_CLASS}" style="width:${layoutWidth}px;`
    + `transform:scale(${zoom});transform-origin:top left;">`
    + bodyHtml
    + '</div></div></foreignObject></svg>';
}

export function svgToDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function measureSheet(bodyHtml: string, styles: string, widthPx: number): PageSize {
  const holder = document.createElement('div');
  holder.style.cssText =
    `position:fixed;left:-10000px;top:0;width:${widthPx}px;visibility:hidden;`;
  const root = holder.attachShadow({ mode: 'open' });
  root.innerHTML =
    `<style>${styles}</style>`
    + `<div class="${SHEET_ROOT_CLASS}" style="width:${widthPx}px;">${bodyHtml}</div>`;
  document.body.appendChild(holder);
  try {
    const inner = root.querySelector<HTMLElement>(`.${SHEET_ROOT_CLASS}`)!;
    const bounds = inner.getBoundingClientRect();
    return {
      width: Math.max(Math.ceil(bounds.width), inner.scrollWidth),
      height: Math.max(Math.ceil(bounds.height), inner.scrollHeight),
    };
  } finally {
    holder.remove();
  }
}

export async function renderHtmlToPngBlob(options: HtmlToPngOptions): Promise<Blob> {
  const { styles, bodyHtml, page: paper, scale = 2, background = '#ffffff' } = options;

  const box = contentBox(paper);
  const initial = measureSheet(bodyHtml, styles, box.width);
  const layoutWidth = initial.width;
  const measured = layoutWidth > box.width ? measureSheet(bodyHtml, styles, layoutWidth) : initial;
  const zoom = fitSheetToPage(measured, box);
  const page = options.trimHeight
    ? { width: paper.width, height: Math.ceil(measured.height * zoom) + paper.height - box.height }
    : paper;
  const svg = buildForeignObjectSvg(bodyHtml, styles, page, background, zoom, layoutWidth);

  const image = new Image();
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error('Không dựng được ảnh từ nội dung tờ chào.'));
    image.src = svgToDataUri(svg);
  });

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(page.width * scale);
  canvas.height = Math.round(page.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Trình duyệt không hỗ trợ dựng ảnh.');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.drawImage(image, 0, 0);

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      blob => (blob ? resolve(blob) : reject(new Error('Không xuất được ảnh PNG.'))),
      'image/png'
    );
  });
}

