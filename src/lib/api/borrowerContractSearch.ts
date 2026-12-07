import type { Customer } from '../../types';
import { fetchContractsByCustomerAPI, fetchCreditContractsByCustomerAPI } from '../api';

export async function findBorrowerByContractNumber(
  borrowers: readonly Customer[],
  number: string,
  isCurrent: () => boolean,
): Promise<Customer | null> {
  const query = number.trim().toLocaleLowerCase('vi-VN');
  for (const borrower of borrowers) {
    if (!isCurrent()) break;
    const [loans, contracts] = await Promise.all([
      fetchContractsByCustomerAPI(borrower.Id), fetchCreditContractsByCustomerAPI(borrower.Id),
    ]);
    if (!isCurrent()) break;
    if (loans.some(loan => loan.ContractNumber?.toLocaleLowerCase('vi-VN').includes(query))
      || contracts.some(contract => contract.HdtdNumber?.toLocaleLowerCase('vi-VN').includes(query))) {
      return borrower;
    }
  }
  return null;
}
