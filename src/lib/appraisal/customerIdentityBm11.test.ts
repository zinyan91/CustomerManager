import { expect, it } from 'vitest';
import { parseCreditExtraction } from '../ai/creditExtract';
import { customerToCreate } from '../creditIntake';
import { newProposal } from './proposal';
import type { Customer } from '../../types';

const scan = parseCreditExtraction(JSON.stringify({ customer: {
  fullName: 'An', birthDate: '1990-01-12', address: 'A', temporaryAddress: 'B',
  spouseName: 'Bình', spouseBirthDate: '1991-08-10', spouseIdCardIssueDate: '2025-02-03',
  spouseIdCardIssuePlace: 'BCA', spouseAddress: 'C', spouseTemporaryAddress: 'D',
} })).customer;
const row = { Id: 1, ...customerToCreate(scan) } as Customer;

it('điền hai cột BM11 từ thông tin đã quét', () => {
  expect(newProposal('1', row, [row]).values).toMatchObject({
    '11.0': '12/01/1990', '12.0': '10/08/1991', '24.0': '03/02/2025',
    '26.0': 'A', '27.0': 'C', '29.0': 'B', '30.0': 'D',
  });
});
