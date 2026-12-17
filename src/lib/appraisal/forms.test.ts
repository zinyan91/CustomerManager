import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import JSZip from 'jszip';
import { filterForms, forms } from './forms';
import { customerValues, draftKey } from './customers';
import { fillWord } from './word';
import type { TemplateMap } from '../../types/appraisal';

const customer = { Id: 42, FullName: 'Thử & <Á>', CifKh: '000013', NationalId: '001234', Phone: '036',
  Address: 'Địa chỉ thử', SpouseName: 'Liên quan', MaritalStatus: '', KhlqRelationship: 'Anh' };

describe('Thẩm định và phê duyệt', () => {
  it('chỉ liệt kê và tìm kiếm tờ trình cá nhân', () => {
    expect(filterForms('').map(f=>f.id)).toEqual(['BM06','BM07','BM08','BM09','BM11','BM22','BM23']);
    expect(filterForms('KHDN')).toEqual([]);
    expect(filterForms('giai trinh').map(f=>f.id)).toEqual(['BM08']);
  });
  it('tách khách hàng, mẫu và bản nhập tay', () => {
    const keys = forms.flatMap(f => [null, 42, 43].map(id => draftKey(f.id, id)));
    expect(new Set(keys).size).toBe(21);
    expect(customerValues('BM06', customer)['13.0']).toBeUndefined();
    expect(customerValues('BM06', { ...customer, KhlqRelationship: 'Vợ / Chồng' })['13.0']).toBe('Liên quan');
    expect(customerValues('BM06', customer)['18.0']).toBe('001234');
    expect(customerValues('BM07', customer)['17.0']).toBe('000013');
    expect(customerValues('BM09', customer)['17.0']).toBe('001234');
  });
  it.each(forms)('đối chiếu bản đồ trường $id với Word', async ({ id }) => {
    const prefix = 'apps/standalone/appraisal/' + id;
    const map: TemplateMap = JSON.parse(readFileSync(prefix + '.json', 'utf8'));
    const zip = await JSZip.loadAsync(readFileSync(prefix + '.docx'));
    const xml = await zip.file('word/document.xml')!.async('string');
    expect(map.id).toBe(id);
    expect(createHash('sha256').update(xml).digest('hex')).toBe(map.digest);
    expect(fillWord(xml, map.fields, {})).toBe(xml);
    const values = customerValues(id, { ...customer, KhlqRelationship: 'Vợ / Chồng', CreditRating: 'A',
      SpouseNationalId: '222', SpousePhone: '111', IdCardIssueDate: '2022-12-10', IdCardIssuePlace: 'Nơi cấp' });
    expect(Object.keys(values).every(key => map.fields.some(field => field.id === key))).toBe(true);
    const result = fillWord(xml, map.fields, values);
    expect(result).toContain('Thử &amp; &lt;Á&gt;');
    expect(result.match(/<w:tc>/g)?.length).toBe(xml.match(/<w:tc>/g)?.length);
    const all = Object.fromEntries(map.fields.map(field => [field.id, field.check ? 'X' : 'Test']));
    const filled = fillWord(xml, map.fields, all);
    expect(filled.split('Test').length - xml.split('Test').length).toBe(map.fields.filter(f => !f.check).length);
  });
});
