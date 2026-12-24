import type { Customer } from '../../types';
import type { FormValues } from '../../types/appraisal';

export const draftKey = (form: string, customer: number | null) => form + '/' + (customer ?? 'manual');

type Source = 'BirthDate' | 'TemporaryAddress' | 'Email' | 'FullName' | 'CifKh' | 'Phone' | 'Address' | 'NationalId' | 'IdCardIssueDate' | 'IdCardIssuePlace'
  | 'CreditRating' | 'SpouseName' | 'SpouseNationalId' | 'SpousePhone';

const bindings: Record<string, Record<string, Source>> = {
  BM11: { '11.0':'BirthDate', '29.0':'TemporaryAddress', '8.0':'FullName', '21.0':'NationalId', '22.0':'IdCardIssueDate', '26.0':'Address', '39.0':'Phone', '42.0':'Email' },
  BM22: { '6.0':'FullName', '7.0':'Address' },
  BM23: { '6.0':'FullName', '7.0':'Address' },
  BM06: { '15.0':'BirthDate','24.0':'TemporaryAddress','12.0': 'FullName', '13.0': 'SpouseName', '18.0': 'NationalId', '18.1': 'IdCardIssueDate',
    '19.0': 'SpouseNationalId', '21.0': 'Address', '27.0': 'Phone', '28.0': 'SpousePhone', '103.0': 'FullName',
    '145.0': 'SpouseName', '1132.0': 'FullName', '1134.0': 'Address', '1136.0': 'CreditRating', '1138.0': 'CifKh' },
  BM07: { '11.0': 'FullName', '12.0': 'SpouseName', '14.0': 'NationalId', '14.1': 'IdCardIssueDate',
    '15.0': 'SpouseNationalId', '17.0': 'CifKh' },
  BM08: { '16.0': 'FullName', '19.0': 'CifKh', '22.0': 'Address' },
  BM09: { '11.0': 'FullName', '17.0': 'NationalId', '19.0': 'IdCardIssueDate', '21.0': 'IdCardIssuePlace',
    '24.0': 'Address', '33.0': 'SpouseName', '39.0': 'SpouseNationalId' },
};

export function customerValues(form: string, customer?: Customer): FormValues {
  const result: FormValues = {};
  if (!customer) return result;
  if (form==='BM11') {
    if (customer.Gender === 'male') result['14.0']='X';
    if (customer.Gender === 'female') result['14.1']='X';
    if (customer.MaritalStatus==='Đã kết hôn') result['32.0']='X';
    if (customer.MaritalStatus==='Độc thân') result['32.1']='X';
    if (['Ly hôn','Góa','Goá'].includes(customer.MaritalStatus)) result['33.0']='X';
  }
  const spouse = /^(vợ|chồng|vợ\s*\/\s*chồng)$/i.test(customer.KhlqRelationship?.trim() ?? '');
  for (const [field, key] of Object.entries(bindings[form])) {
    if (key.startsWith('Spouse') && !spouse) continue;
    const value = customer[key];
    if (!value?.trim()) continue;
    result[field] = key.endsWith('Date') ? value.replace(/^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/, '$3/$2/$1') : value;
  }
  return result;
}
