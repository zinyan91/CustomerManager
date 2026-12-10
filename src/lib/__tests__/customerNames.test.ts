import { describe, expect, it } from 'vitest';
import { applyCustomerNames, buildCustomerNameMap, resolveCustomerName } from '../customerNames';

describe('customerNames', () => {
  it('chuẩn hóa CIF bỏ số 0 đầu, khoảng trắng thừa và ưu tiên KH đang hoạt động', () => {
    const map = buildCustomerNameMap([
      { CifKh: '003151561', FullName: 'Nguyễn Thị Tuyết Vân (cũ)', ArchivedAt: '2026-01-01T00:00:00Z' },
      { CifKh: ' 3151561 ', FullName: ' Nguyễn Thị Tuyết Vân ', ArchivedAt: null },
      { CifKh: '001234', FullName: 'Trần Văn Bình', ArchivedAt: '2026-02-01T00:00:00Z' },
      { CifKh: '001234', FullName: '   ', ArchivedAt: null },
      { CifKh: '', FullName: 'Bỏ qua' },
    ]);

    expect(map.get('3151561')).toBe('Nguyễn Thị Tuyết Vân');
    expect(map.get('1234')).toBe('Trần Văn Bình');
    expect(map.size).toBe(2);
  });

  it('resolveCustomerName trả tên có dấu theo CIF hoặc fallback về tên gốc trong file', () => {
    const map = new Map([['1', 'Nguyễn Văn An']]);
    expect(resolveCustomerName('0001', 'NGUYEN VAN AN', map)).toBe('Nguyễn Văn An');
    expect(resolveCustomerName('999', 'KHACH MOI', map)).toBe('KHACH MOI');
  });

  it('applyCustomerNames giữ nguyên tham chiếu dòng không đổi và cập nhật dòng khớp CIF', () => {
    const map = new Map([['1', 'Nguyễn Văn An']]);
    const row1 = { customerCode: '001', customerName: 'NGUYEN VAN AN', debt: 100 };
    const row2 = { customerCode: '002', customerName: 'TRAN VAN BINH', debt: 200 };
    const result = applyCustomerNames([row1, row2], map);

    expect(result[0]).toEqual({ customerCode: '001', customerName: 'Nguyễn Văn An', debt: 100 });
    expect(result[1]).toBe(row2);
  });
});
