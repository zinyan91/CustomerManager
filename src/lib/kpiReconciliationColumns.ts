const hiddenColumns = new Set([
  'Mã NV', 'Mã nhân viên', 'Mã chức danh', 'Số CIF', 'CIF',
  'Tình trạng chi tiết nhân sự', 'Tình trạng nhân sự', 'KH - Tổng',
  'Ngày làm việc tính KPIs', 'Ngày vào làm', 'Thâm niên', 'SRBO quản lý',
]);

export function reconciliationColumns(labels: string[], tab: 'data' | 'scores') {
  return labels.map((label, index) => ({ label, index })).filter(({ label }) => {
    if (label === 'Họ và tên') return true;
    const score = /^Điểm\s*-/.test(label);
    return tab === 'scores' ? score : !score && !hiddenColumns.has(label);
  });
}
