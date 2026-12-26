import type { Customer } from '../types';

export function bm02Spouse(customer?: Pick<Customer,
  'KhlqRelationship' | 'MaritalStatus' | 'SpouseName' | 'CifKhlq' | 'SpouseNationalId'
>) {
  const relation = customer?.KhlqRelationship?.trim();
  const married = relation ? /^vợ\s*\/\s*chồng$/iu.test(relation) :
    customer?.MaritalStatus?.trim() === 'Đã kết hôn';
  return {
    spouseName: married ? customer?.SpouseName?.trim() ?? '' : '',
    spouseCif: married ? customer?.CifKhlq?.trim() ?? '' : '',
    spouseNationalId: married ? customer?.SpouseNationalId?.trim() ?? '' : '',
  };
}
