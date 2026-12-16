import { readFileSync } from 'node:fs';
import JSZip from 'jszip';
import { SaxesParser } from 'saxes';
import { expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { parseXmlReport } from '../xmlReport';
import { taxTemplates } from '../taxXml/registry';
import { fillTaxWorkbook } from '../taxXml/excel';
import { renderTaxForm } from '../taxXml/render';
import { isAmount } from '../taxXml/forms';

function sample(income: boolean, count: number) {
  const spec = income ? taxTemplates.tndn294 : taxTemplates.khbs283;
  const fields = new Map<string, string>();
  const put = (key: string, value = '0') => fields.set(key, value);
  const info = 'TTinChung/TTinTKhaiThue/';
  const meta = info + 'TKhaiThue/';
  const main = 'CTieuTKhaiChinh/';
  put(info + 'NNT/tenNNT', 'Đơn vị thử');
  put(info + 'NNT/mst', '0123456789');
  const period = income ? '2025' : '2/2025';
  for (const [key, value] of Object.entries({
    maTKhai: spec.code,
    loaiTKhai: spec.type,
    pbanTKhaiXML: spec.version,
    tenTKhai: income ? '03/TNDN' : '01/GTGT',
    kyKKhai: period,
    kieuKy: income ? 'Y' : 'Q',
    soLan: income ? '0' : '1',
    ngayKy: '2026-03-21',
    kyKKhaiTuNgay: '01/01/2025',
    kyKKhaiDenNgay: '31/12/2025',
  }))
    put(meta + key, value);
  for (const [, key] of spec.html.matchAll(/\{\{([\w/]+)\}\}/g)) {
    if (!isAmount(key) || key.startsWith('detail/')) continue;
    put((key.startsWith('PL') ? 'PLuc/' : main) + key);
  }
  if (income) {
    put(main + 'ct05', '100.00');
    put(main + 'ctC7_thueSuat', '20');
    put(main + 'ct04_ten', 'Ngành thử');
    put(main + 'ctA1', '-800');
    put('PLuc/PLuc_03_1A_TNDN/ct22', '-900');
    for (const group of ['CtE1', 'CtE2', 'CtE5'])
      for (const code of group === 'CtE2'
        ? ['soKK', 'tieuMuc1053']
        : ['soKK', 'tieuMuc1052', 'tieuMuc1056', 'tieuMuc1057', 'tieuMuc1099'])
        put(main + 'NghiaVuThue/' + group + '/' + code);
  } else {
    put(main + 'ct21', 'false');
    for (const name of spec.annexes) {
      put('PLuc/' + name + '/ma_DonViTien', 'VND');
      const header = 'PLuc/' + name + '/Header/';
      for (const [k, v] of Object.entries({
        maTKhai: '842',
        mst: '0123456789',
        soLan: '1',

        'KyKKhaiThue/kyKKhai': period,
      }))
        put(header + k, v);
    }
    for (let i = 0; i < count; i++) {
      const row = 'PLuc/PL01_1_KHBS/Muc_A/DSachHSo/BKeHSo/CTietHSo/ChiTiet' + i + '/';
      for (const [key, value] of Object.entries({
        ct3_ma: '[26]',
        ct3_ten: 'Điều chỉnh ' + i,
        ct04: '20',
        ct05: '18',
        ct06: String(-i),
        ct7: '0',
        ct8: '',
      }))
        put(row + key, value);
    }
  }
  function tree(prefix: string): string {
    if (fields.has(prefix.slice(0, -1))) return fields.get(prefix.slice(0, -1))!;
    const children = new Set(
      [...fields.keys()]
        .filter((k) => k.startsWith(prefix))
        .map((k) => k.slice(prefix.length).split('/')[0]),
    );
    return [...children]
      .map((child) => {
        const tag = child.replace(/^ChiTiet\d+$/, 'ChiTiet');
        return '<' + tag + '>' + tree(prefix + child + '/') + '</' + tag + '>';
      })
      .join('');
  }
  return '<HSoThueDTu><HSoKhaiThue>' + tree('') + '</HSoKhaiThue></HSoThueDTu>';
}

async function readBook(income: boolean, count: number) {
  const form = parseXmlReport(sample(income, count)).form!;
  const bytes = await fillTaxWorkbook(
    new Uint8Array(readFileSync('src/lib/taxXml/' + form.kind + '.xlsx')).buffer,
    form,
  );
  const zip = await JSZip.loadAsync(bytes);
  for (const sheet of zip.file(/^xl\/worksheets\/sheet\d+\.xml$/)) {
    const xml = await sheet.async('string');
    new SaxesParser({ xmlns: true }).write(xml).close();
    expect(xml).not.toContain('{{');
  }
  const html = renderTaxForm(form);
  expect(html).not.toContain('{{');
  return { html, book: XLSX.read(bytes, { type: 'array', cellStyles: true }) };
}

it.each([3, 4])('giữ đủ %i dòng KHBS và các dòng tổng', async (count) => {
  const { book, html } = await readBook(false, count);
  expect(book.SheetNames).toEqual(['01', '01_KHBS', '01_1_KHBS']);
  expect(html.match(/data-detail=/g)).toHaveLength(count);
  expect(book.Sheets['01'].CH11.v).toBe('1');
  const sheet = book.Sheets['01_1_KHBS'];
  expect(sheet['CW' + (46 + count)].v).toBe(1 - count);
  expect(Boolean(sheet['!rows']?.[49]?.hidden)).toBe(count === 3);
  expect(sheet.EB52.v).toBe(0);
});
it('tách số liệu quyết toán và phụ lục 03-1A', async () => {
  const { book, html } = await readBook(true, 0);
  expect(book.SheetNames).toEqual(['03', '03-1A']);
  expect(book.Sheets['03'].AE43.v).toBe(-800);
  expect(book.Sheets['03-1A'].T41.v).toBe(-900);
  expect(html).toContain('-900');
});
it('chặn xuất nếu không đủ chỗ cho dòng điều chỉnh hoặc sai thuế suất của mẫu', () => {
  expect(parseXmlReport(sample(false, 5)).form).toBeUndefined();
  expect(
    parseXmlReport(sample(true, 0).replace('>20</ctC7_thueSuat>', '>17</ctC7_thueSuat>')).form,
  ).toBeUndefined();
});
