import { taxTemplates } from './registry';
import JSZip from 'jszip';
import { escapeXml } from '../ooxml';
import { isAmount, type TaxForm } from './forms';

export async function fillTaxWorkbook(template: ArrayBuffer, form: TaxForm) {
  const book = await JSZip.loadAsync(template);
  const sheets = book.file(/^xl\/worksheets\/sheet\d+\.xml$/);
  if (sheets.length !== taxTemplates[form.kind].sheets) throw new Error('Sai mẫu Excel HTKK.');
  for (const sheet of sheets) {
    const xml = await sheet.async('string');
    const rows =
      form.kind === 'khbs283' && sheet.name.endsWith('sheet3.xml')
        ? xml.replace(/<row r="(47|48|49|50)" /g, (tag, row) =>
            Number(row) - 47 >= Number(form.values.detailCount) ? tag + 'hidden="1" ' : tag,
          )
        : xml;
    const filled = rows.replace(
      / t="inlineStr"><is><t>\{\{([\w/]+)\}\}<\/t><\/is>/g,
      (_, key: string) => {
        const value = form.values[key] ?? '';
        if (form.kind === 'tndn294' && key === 'ct05') return '><v>' + value + '</v>';
        if (!value && key.startsWith('detail/')) return '>';
        if (!isAmount(key)) return ' t="inlineStr"><is><t>' + escapeXml(value) + '</t></is>';
        if (!/^-?\d{1,15}$/.test(value)) throw new Error('Không thể xuất chính xác số liệu tại ' + key);
        return '><v>' + value + '</v>';
      },
    );
    book.file(sheet.name, filled);
  }
  return book.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}
