import { describe, expect, it } from 'vitest';
import { dateBucket, uniqueOfficerByCif } from '../management';

describe('theo dõi khoản vay', () => {
  it('áp dụng đúng các mốc ngày từ gần nhất đến xa nhất', () => {
    const today = '2026-12-01';
    const dates = [null, '2026-11-30', today, '2026-12-02', '2026-12-06', '2026-12-07',
      '2026-12-16', '2026-12-17', '2026-12-31', '2027-01-01'];
    expect(dates.map(date => dateBucket(date, today))).toEqual([
      null, 'due', 'due', 'five', 'five', 'fifteen', 'fifteen', 'thirty', 'thirty', null,
    ]);
  });

  it('đối chiếu CIF dạng số có số 0 đầu và bỏ CIF có nhiều cán bộ', () => {
    expect([...uniqueOfficerByCif([
      { customerCode: '00123', officerCode: 'A' },
      { customerCode: '123', officerCode: 'A' },
      { customerCode: '124', officerCode: 'B' },
      { customerCode: '0124', officerCode: 'C' },
      { customerCode: '125', officerCode: '' },
    ])]).toEqual([['123', 'A']]);
  });
});
