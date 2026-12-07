import { expect, it } from 'vitest';
import { readCardReportRow, isDebitReportCard } from '../cardReport';

it('giữ các cột tô vàng và giải mã theo danh mục thẻ', () => {
  const cells: Record<string, string> = {
    CIF: '000012345', 'CUST NAME': 'Khách mẫu', 'PRODUC PLAN': 'MCCR_STAND',
    'PLASTIC STATUS': 'U', 'PLASTIC CODE': 'MCCR_STAND - MC CREDIT HAPPY (STANDARD)',
    'CREDIT LIMIT': ' 10,000,000 ', 'CREDIT POLICY': 'A2_KHCN_TSBD_BDS',
  };
  const row = readCardReportRow(key => cells[key]);
  expect(row).toMatchObject({
    cif: '000012345', customerName: 'Khách mẫu', productPlan: 'MCCR_STAND',
    productName: 'Mastercard Credit Happy', status: 'U',
    plasticCode: 'MCCR_STAND - MC CREDIT HAPPY (STANDARD)', creditLimit: 10_000_000,
    policyCode: 'A2_KHCN_TSBD_BDS',
  });
  expect(row.policyName).toBeTruthy();
  expect(row).not.toHaveProperty('cardNumber');
});

it('nhận diện mã loại thẻ ghi nợ trong file', () => {
  expect(isDebitReportCard('NP_VCCS - THE VCCS DEBIT NAPAS')).toBe(true);
  expect(isDebitReportCard('MCD_STAND - MC DEBIT MYSTYLE')).toBe(true);
  expect(isDebitReportCard('MCCR_STAND - MC CREDIT HAPPY')).toBe(false);
});
