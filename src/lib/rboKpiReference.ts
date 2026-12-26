export const RBO_KPI_RANKS = ['RBO1', 'RBO2', 'RBO3', 'RBO4', 'RBO5', 'RBO6'] as const;

export const RBO_KPI_REFERENCE = [
  { id: 'netLoan', label: 'Tăng ròng dư nợ', unit: 'Triệu đồng', targets: [1200, 1300, 1700, 1900, 2200, 3000] },
  { id: 'netDeposit', label: 'Tăng ròng huy động CKH bình quân', unit: 'Triệu đồng', targets: [900, 1000, 1300, 1400, 1600, 2000] },
  { id: 'netCasa', label: 'Tăng ròng CASA bình quân', unit: 'Triệu đồng', targets: [140, 160, 210, 230, 260, 310] },
  { id: 'managedLoan', label: 'Quản lý quy mô dư nợ', unit: 'Triệu đồng', targets: [40000, 43100, 56000, 61600, 71000, 85000] },
  { id: 'fees', label: 'Doanh số phí', unit: 'Triệu đồng', targets: [17, 18, 24, 26, 38, 50] },
  { id: 'activeCustomers', label: 'Số lượng khách hàng active', unit: 'Khách hàng', targets: [18, 20, 26, 29, 34, 41] },
  { id: 'cards', label: 'Số lượng thẻ tín dụng active', unit: 'Thẻ', targets: [3, 3, 3, 4, 4, 5] },
] as const;
