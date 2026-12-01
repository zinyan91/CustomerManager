import { describe, expect, it } from 'vitest';
import { calculateSmsBankingFee, filterChargeCodes, filterFeeSections, normalizeSearchText } from '../search';
import { PL01_BEAUTIFUL_ACCOUNTS, PL02_SECTIONS, PL03_SECTIONS, PL04_SECTIONS } from '../schedule2932Part1';
import { PL05_SECTIONS, PL06_SECTIONS, PL07_CARD_TABLES, PL08_SECTIONS } from '../schedule2932Part2';
import { PL09_CHARGE_CODES } from '../chargeCodes2932';

describe('Biểu phí dịch vụ QĐ 2932/2026/QĐ-BĐH', () => {
  it('tính phí SMS Banking khớp đúng ví dụ và giới hạn trần 200.000đ', () => {
    expect(calculateSmsBankingFee(0)).toEqual({ rawFee: 0, billedFee: 0, extraMessages: 0, capped: false });
    expect(calculateSmsBankingFee(10)).toEqual({ rawFee: 15_000, billedFee: 15_000, extraMessages: 0, capped: false });
    expect(calculateSmsBankingFee(20)).toEqual({ rawFee: 15_000, billedFee: 15_000, extraMessages: 0, capped: false });
    expect(calculateSmsBankingFee(21)).toEqual({ rawFee: 15_800, billedFee: 15_800, extraMessages: 1, capped: false });
    expect(calculateSmsBankingFee(258)).toEqual({ rawFee: 205_400, billedFee: 200_000, extraMessages: 238, capped: true });
  });

  it('đủ dữ liệu 9 phụ lục từ văn bản', () => {
    expect(PL01_BEAUTIFUL_ACCOUNTS.length).toBe(15);
    expect(PL02_SECTIONS.length).toBe(6);
    expect(PL03_SECTIONS.length).toBe(3);
    expect(PL04_SECTIONS.length).toBe(1);
    expect(PL05_SECTIONS.length).toBe(1);
    expect(PL06_SECTIONS.length).toBe(1);
    expect(PL07_CARD_TABLES.length).toBe(3);
    expect(PL08_SECTIONS.length).toBe(1);
    expect(PL09_CHARGE_CODES.length).toBeGreaterThan(70);
  });

  it('tìm kiếm không dấu hoạt động đúng trên biểu phí và bảng mã phí', () => {
    expect(normalizeSearchText('Mượn Hồ Sơ Đổi Thửa')).toBe('muon ho so doi thua');
    const foundFees = filterFeeSections([...PL05_SECTIONS, ...PL08_SECTIONS], 'cam ket rut von');
    expect(foundFees.flatMap((s) => s.rows).length).toBeGreaterThan(0);

    const foundCodes = filterChargeCodes(PL09_CHARGE_CODES, 'CN-STD.17');
    expect(foundCodes).toHaveLength(1);
    expect(foundCodes[0].accountPseudonym).toBe('I7091001-7091A');
  });
});
