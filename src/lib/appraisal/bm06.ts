import {cicStarts,editCicRows} from './bm06CicRows';
import {applyRelationshipEdit} from './bm06Relationship';
import { partnerValues } from './partner';
import { submissionValues } from './submission';
import type { Customer } from '../../types';
import type { FormValues } from '../../types/appraisal';
import { customerValues } from './customers';

export const newLoan = () => ({ kind: '', currency: 'VND', limit: '', balance: '' });
export type Loan = ReturnType<typeof newLoan>;
export const loansFrom = (raw?: string): Loan[] => raw ? JSON.parse(raw) : [];
const marital = ['30.0', '30.1', '31.0'];
const exclusive = [marital, ['42.0','42.1'], ['104.0','104.1'], ['146.0','146.1'], ['202.0','202.1','202.2']];
export const legalDetail = /^(19[45689]|200)\.1$/;

export function editBM06(previous: FormValues, field: string, value: string) {
  const start=cicStarts.find(n=>field===n+'.rows');
  if(start)return editCicRows(previous,start,value);
  const next = { ...previous };
  if (field === 'loans') delete next['64.0'];
  if (value) for (const key of exclusive.find(group => group.includes(field)) ?? []) next[key] = '';
  const detail = field.replace(/\.0$/, '.1');
  if (!value && legalDetail.test(detail)) next[detail] = '';
  next[field] = value;
  applyRelationshipEdit(next,field);
  return next;
}

export function bm06Values(draft: FormValues, borrower?: Customer, customers:Customer[] = []) {
  const base = customerValues('BM06', borrower);
  const status = borrower?.MaritalStatus;
  if (status === 'Độc thân') base['30.0'] = 'X';
  if (status === 'Đã kết hôn') base['30.1'] = 'X';
  if (status === 'Góa' || status === 'Goá') base['31.0'] = 'X';
  const result: FormValues = { ...base, ...partnerValues('BM06',draft,borrower,customers), ...draft, ...submissionValues('BM06',draft) };
  const currencies = new Set(loansFrom(draft.loans).map(row => row.currency));
  result['64.0'] = draft['64.0'] ?? (currencies.size === 1 ? [...currencies][0] : '');
  result['103.0'] = draft['103.0'] ?? result['12.0'] ?? '';
  result['145.0'] = draft['145.0'] ?? result['13.0'] ?? '';
  return result;
}
