import { resolveTemplate, taxTemplates, type TemplateId } from '../taxXml/registry';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { parseXmlReport } from '../xmlReport';
import { renderTaxForm } from '../taxXml/render';
import { fillTaxWorkbook } from '../taxXml/excel';
import { isAmount } from '../taxXml/forms';
import financial from '../taxXml/b01b232.html?raw';

const codes =
  '22 23 24 23a 24a 25 26 27 28 29 30 31 32 33 32a 34 35 36 37 38 39a 40a 40b 40 41 42 43'.split(' ');
const xml = `<HSoThueDTu xmlns="urn:test"><HSoKhaiThue><TTinChung><TTinTKhaiThue>
<TKhaiThue><maTKhai>842</maTKhai><tenTKhai>01/GTGT</tenTKhai><pbanTKhaiXML>2.8.3</pbanTKhaiXML>
<loaiTKhai>C</loaiTKhai><kieuKy>Q</kieuKy><kyKKhai>3/2026</kyKKhai><ngayKy>2026-10-25</ngayKy></TKhaiThue>
<NNT><mst>0123456789</mst><tenNNT>=&lt;script&gt;</tenNNT></NNT></TTinTKhaiThue></TTinChung>
<CTieuTKhaiChinh><ct21>false</ct21>${codes.map((k, i) => `<ct${k}>${i}</ct${k}>`).join('')}</CTieuTKhaiChinh>
</HSoKhaiThue></HSoThueDTu>`;

function template(name: string) {
  return new Uint8Array(readFileSync('src/lib/taxXml/' + name + '.xlsx')).buffer;
}

describe('Đọc XML thuế', () => {
  it('giữ MST, số 0 và văn bản khi in hoặc xuất Excel', async () => {
    const form = parseXmlReport(xml).form!;
    const html = renderTaxForm(form);
    expect(html).toContain('Quý 3 năm 2026');
    expect(html).toContain('=&lt;script&gt;');
    expect(html).not.toContain('{{');
    const bytes = await fillTaxWorkbook(template('gtgt283'), form);
    const sheet = XLSX.read(bytes, { type: 'array' }).Sheets['01'];
    expect(sheet.AJ17.v).toBe('0');
    expect(sheet.AJ15.f).toBeUndefined();
    expect(sheet.AJ15.v).toBe('=<script>');
    expect(sheet.CT53.v).toBe(0);
    expect(sheet.CT78.v).toBe(26);
    expect(sheet.BW56.v).toBe(1);
  });
  it('không xuất nhầm phiên bản, tờ khai bổ sung hoặc hồ sơ thiếu chỉ tiêu', () => {
    for (const input of [
      xml.replace('2.8.3', '2.5.0'),
      xml.replace('>C<', '>B<'),
      xml.replace('<ct22>0</ct22>', ''),
      xml.replace('</HSoKhaiThue>', '<PLuc><X/></PLuc></HSoKhaiThue>'),
    ]) {
      expect(parseXmlReport(input).form).toBeUndefined();
    }
  });
  it('chọn đúng mẫu 2.7.4', () => {
    const form = parseXmlReport(xml.replace('2.8.3', '2.7.4')).form!;
    expect(renderTaxForm(form)).toContain('Phường/xã:');
  });
  it('từ chối DTD và XML hỏng', () => {
    expect(() => parseXmlReport('<!DOCTYPE x><x/>')).toThrow(/DOCTYPE/);
    expect(() => parseXmlReport('<a></b>')).toThrow();
  });
  it('giữ 954 ô số liệu B01b và ba phụ lục theo mẫu', async () => {
    const keys = Array.from(financial.matchAll(/\{\{([\w/]+)\}\}/g), (m) => m[1]).filter(isAmount);
    expect(new Set(keys).size).toBe(954);
    const values = Object.fromEntries(keys.map((k, i) => [k, String(i + 1)]));
    const bytes = await fillTaxWorkbook(template('b01b232'), { kind: 'b01b232', values });
    const book = XLSX.read(bytes, { type: 'array' });
    expect(book.SheetNames).toEqual(['01', '01-1', '01-2', '01-4']);
    expect(book.Sheets['01'].R40.v).toBe(Number(values['SoCuoiNam/ct100']));
    expect(book.Sheets['01-4'].AM170.v).toBe(Number(values['PL_CDTK/SoDuCuoiKy/Co/tongCong']));
  });
});

describe('Chọn mẫu theo phiên bản XML', () => {
  it.each(Object.keys(taxTemplates) as TemplateId[])('%s khớp đúng mã, loại và đủ phụ lục', (id) => {
    const spec = taxTemplates[id];
    const meta = { maTKhai: spec.code, pbanTKhaiXML: spec.version, loaiTKhai: spec.type };
    expect(resolveTemplate(meta, [...spec.annexes].reverse())).toBe(id);
    expect(resolveTemplate({ ...meta, pbanTKhaiXML: '99.0.0' }, spec.annexes)).toBeUndefined();
    expect(resolveTemplate({ ...meta, loaiTKhai: 'unknown' }, spec.annexes)).toBeUndefined();
    expect(resolveTemplate({ ...meta, maTKhai: '000' }, spec.annexes)).toBeUndefined();
    expect(resolveTemplate(meta, [...spec.annexes, 'PL_moi'])).toBeUndefined();
    expect(spec.excel).toContain(id + '.xlsx');
  });
});
