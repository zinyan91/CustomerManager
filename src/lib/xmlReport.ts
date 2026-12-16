import { SaxesParser } from 'saxes';

import { matchTaxForm, type TaxForm } from './taxXml/forms';

export interface XmlReport {
  title: string;
  fields: [string, string][];
  form?: TaxForm;
}

export function parseXmlReport(xml: string): XmlReport {
  const fields: XmlReport['fields'] = [];
  const stack: { key: string; text: string }[] = [];
  const values: Record<string, string> = Object.create(null);
  const base = 'HSoThueDTu/HSoKhaiThue/';
  const info = base + 'TTinChung/TTinTKhaiThue/';
  const main = base + 'CTieuTKhaiChinh/';
  const annexes: string[] = [];
  let supported = true;
  const detail = base + 'PLuc/PL01_1_KHBS/Muc_A/DSachHSo/BKeHSo/CTietHSo/ChiTiet';
  let detailCount = 0;
  const parser = new SaxesParser({ xmlns: true });
  parser.on('doctype', () => {
    throw new Error('Không hỗ trợ XML chứa DOCTYPE.');
  });
  parser.on('opentag', (tag) => {
    if (stack.length >= 80) throw new Error('XML có quá nhiều cấp lồng nhau.');
    stack.push({ key: tag.local, text: '' });
    if (tag.local === 'DLyThue') supported = false;
    if (stack.at(-2)?.key === 'PLuc') annexes.push(tag.local);
  });
  function append(text: string) {
    if (stack.length) stack[stack.length - 1].text += text;
  }
  parser.on('text', append);
  parser.on('cdata', append);
  parser.on('closetag', () => {
    const path = stack.map((n) => n.key).join('/');
    const { key, text } = stack.pop()!;
    if (path.includes('/CKyDTu/')) return;
    const value = text.trim();
    if (value) fields.push([path, value]);
    if (fields.length > 20000) throw new Error('XML vượt quá 20.000 trường.');
    if (!path.startsWith(info) && !path.startsWith(main) && !path.startsWith(base + 'PLuc/')) return;
    if (path === detail) {
      detailCount++;
      return;
    }
    const field = path.startsWith(detail + '/')
      ? 'detail/' + detailCount + '/' + key
      : path.startsWith(main + 'NghiaVuThue/')
        ? path.slice(main.length)
        : path.startsWith(base + 'PLuc/')
          ? path.slice(base.length + 5)
          : path.startsWith(main) && /\/(SoCuoiNam|SoDauNam|ThuyetMinh)\//.test(path)
            ? path.slice(main.length)
            : key;
    if (Object.hasOwn(values, field)) supported = false;
    values[field] = value;
  });
  parser.write(xml).close();
  if (!fields.length) throw new Error('Tệp XML không có nội dung để hiển thị.');
  if (detailCount) values.detailCount = String(detailCount);
  const title = [values.tenTKhai, values.maTKhai, values.pbanTKhaiXML && 'XML ' + values.pbanTKhaiXML]
    .filter(Boolean)
    .join(' · ');
  return { title, fields, form: supported ? matchTaxForm(values, annexes) : undefined };
}
