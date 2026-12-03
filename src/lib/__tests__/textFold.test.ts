import { describe, expect, it } from 'vitest';
import { foldSearch, foldVi, stripDiacritics } from '../textFold';

describe('textFold', () => {
  it('bỏ dấu, giữ hoa thường, đổi đ/Đ', () => {
    expect(stripDiacritics('Đường Nguyễn Huệ')).toBe('Duong Nguyen Hue');
    expect(stripDiacritics('Ơn ước ỷ')).toBe('On uoc y');
  });

  it('foldVi chuyển chữ thường', () => {
    expect(foldVi('NHÓM NỢ Đủ')).toBe('nhom no du');
  });

  it('foldSearch gộp khoảng trắng, cắt hai đầu, chịu được null', () => {
    expect(foldSearch('  Số   123/QĐ-NHNN  ')).toBe('so 123/qd-nhnn');
    expect(foldSearch(null)).toBe('');
    expect(foldSearch(undefined)).toBe('');
    expect(foldSearch('')).toBe('');
  });
});
