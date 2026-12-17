import { describe, expect, it } from 'vitest';
import { loansByDateBucket, dateBucket, uniqueOfficerByCif } from '../management';
import { loanTrackingPeriodOptions, loanTrackingUploadDate } from '../uploadDate';

describe('theo dõi khoản vay', () => {
  it('hiện ngày nạp theo giờ Việt Nam và vẫn phân biệt hai kỳ nạp cùng ngày', () => {
    expect(loanTrackingUploadDate('2026-12-09T17:00:00.000Z')).toBe('2026-12-10');
    expect(loanTrackingPeriodOptions([
      { period: '2026-12-08', uploadedAt: '2026-12-09T17:00:00.000Z', rowCount: 5 },
      { period: '2026-12-09', uploadedAt: '2026-12-10T00:00:00.000Z', rowCount: 6 },
      { period: '2026-12-07', uploadedAt: '2026-12-07T00:00:00.000Z', rowCount: 6 },
    ])).toEqual([
      { value: '2026-12-08', label: '10/12/2026 (kỳ 08/12/2026)' },
      { value: '2026-12-09', label: '10/12/2026 (kỳ 09/12/2026)' },
      { value: '2026-12-07', label: '07/12/2026' },
    ]);
  });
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

it('lọc theo cả ba mốc ngày và chỉ tính mỗi khoản một lần trong từng thẻ', () => {
  const a = { maturity: '2026-12-02', nextRateDate: '2026-12-04', nextDueDate: '2026-12-18' };
  const b = { maturity: null, nextRateDate: '2026-12-01', nextDueDate: '2026-12-09' };
  const groups = loansByDateBucket([a, b, { maturity: '2027-02-10', nextRateDate: null, nextDueDate: null }], '2026-12-01');
  expect(groups).toEqual({ due: [b], five: [a], fifteen: [b], thirty: [a] });
});
