import { useDocsFont } from '../../../hooks/useDocsFont';
import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { paintField } from '../../../lib/appraisal/paintField';
import type { FormProps } from './InputGroup';

type PreviewProps = Omit<FormProps, 'change' | 'focus'> & { pdf: PDFDocumentProxy; page: number; bm06: boolean; focused: string };

export function FormPage({ bm06, pdf, page, fields, values, focused }: PreviewProps) {
  const font = useDocsFont();
  const canvas = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState('');
  const [scale, setScale] = useState(0);
  useEffect(() => {
    const target = canvas.current;
    const layer = overlay.current;
    if (!target || !layer) return;
    let cancelled = false;
    let stop: (() => void) | undefined;
    void pdf.getPage(page).then(async sheet => {
      if (cancelled) return;
      const viewport = sheet.getViewport({ scale: 2 });
      target.width = layer.width = viewport.width;
      target.height = layer.height = viewport.height;
      const task = sheet.render({ canvas: target, viewport });
      stop = () => task.cancel();
      await task.promise;
      if (!cancelled) setScale(viewport.scale);
    }).catch(e => { if (!cancelled) setError(e.message); });
    return () => { cancelled = true; stop?.(); };
  }, [pdf, page]);

  useEffect(() => {
    const ctx = overlay.current?.getContext('2d');
    if (!ctx || !scale) return;
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    for (const field of fields) {
      const text = values[field.id] ?? '';
      if (!text.trim() && !field.cell?.caption) continue;
      ctx.save();
      ctx.scale(scale, scale);
      ctx.translate(field.x, field.y);
      paintField(ctx, field, text, bm06, font);
      ctx.restore();
    }
  }, [scale, fields, values, bm06, font]);

  const active = fields.find(f => f.id === focused);
  useEffect(() => {
    const target = canvas.current;
    const panel = target?.parentElement?.parentElement;
    if (!panel || !active || !scale || !target || panel.scrollHeight <= panel.clientHeight) return;
    const top = active.y * scale * target.clientHeight / target.height;
    if (top < panel.scrollTop || top > panel.scrollTop + panel.clientHeight - 50) {
      panel.scrollTop = Math.max(0, top - panel.clientHeight / 3);
    }
  }, [active, scale]);

  return <div className="relative border border-line bg-white">
    {error && <p role="alert" className="p-3 text-neg">{error}</p>}
    <canvas className="block w-full" ref={canvas} aria-label={'Xem trước trang ' + page} />
    <canvas className="absolute inset-0 w-full pointer-events-none" ref={overlay} aria-hidden />
  </div>;
}
