import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const nguon = readFileSync(
  resolve(dirname(fileURLToPath(import.meta.url)), '../Header.tsx'),
  'utf8',
);

describe('Header không tự truy vấn cơ sở dữ liệu và đã bỏ cụm Trực tuyến', () => {
  it('không nhập supabase', () => {
    expect(nguon).not.toContain("from '../lib/supabase'");
  });

  it('không đặt vòng lặp định kỳ', () => {
    expect(nguon).not.toContain('setInterval');
  });

  it('không còn chấm trạng thái Trực tuyến hay useApiHealth', () => {
    expect(nguon).not.toContain('navigator.onLine');
    expect(nguon).not.toContain('useApiHealth');
    expect(nguon).not.toContain('header.online');
  });
});
