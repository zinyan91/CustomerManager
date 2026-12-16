import { escapeXml } from '../ooxml';
import { isAmount, type TaxForm } from './forms';
import { taxTemplates } from './registry';
import css from './ihtkk.css?raw';

export function renderTaxForm(form: TaxForm) {
  const { html: template, scale } = taxTemplates[form.kind];
  const pages =
    form.kind === 'khbs283'
      ? template.replace(/<tr data-detail="(\d+)">.*?<\/tr>/g, (row, i) =>
          Number(i) < Number(form.values.detailCount) ? row : '',
        )
      : template;
  const body = pages.replace(/\{\{([\w/]+)\}\}/g, (_, key: string) => {
    const value = form.values[key] ?? '';
    if (isAmount(key) && /^-?\d+$/.test(value)) return BigInt(value).toLocaleString('vi-VN');
    return escapeXml(key === 'tenTKhai' ? value.toUpperCase() : value);
  });
  const printScale = '@media print{body{zoom:' + scale + '}}';
  return (
    '<!doctype html><html lang="vi"><meta charset="utf-8"><style>' +
    css +
    printScale +
    '@page{size:A4 portrait;margin:12mm 15mm}body{margin:0}tr{break-inside:avoid}</style><body>' +
    body +
    '</body></html>'
  );
}
