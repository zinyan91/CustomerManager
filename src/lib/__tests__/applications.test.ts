import { describe, expect, it } from 'vitest';
import { applicationPages } from '../applications';
import { MODULE_IDS } from '../modules';

describe('Phân quyền theo ứng dụng', () => {
  it('Office chỉ hiện các màn đã cấp và bỏ màn bị tắt', () => {
    expect(applicationPages('office', ['tools', 'storage'], ['storage']).map(p => p.id)).toEqual(['blog']);
    expect(applicationPages('office', ['dispatch'], []).map(p => p.id)).toEqual(['dispatches']);
    expect(applicationPages('office', ['rates'], [])).toEqual([]);
  });

  it('Tra cứu có sáu công cụ riêng và lọc quyền từng mục', () => {
    expect(applicationPages('tracuu', MODULE_IDS, []).map(p => p.id))
      .toEqual(['mdsdv', 'card-policies', 'service-fees', 'rate-quote', 'cof', 'quiz-bank']);
    expect(applicationPages('tracuu', ['rates'], ['cof']).map(p => p.id)).toEqual(['rate-quote']);
  });

  it('Hồ sơ kiểm tra quyền tín dụng và cờ biểu mẫu', () => {
    expect(applicationPages('docs', ['credit'], [])).toHaveLength(1);
    expect(applicationPages('docs', ['credit'], ['templates'])).toHaveLength(0);
    expect(applicationPages('docs', ['tools'], [])).toHaveLength(0);
  });
});
