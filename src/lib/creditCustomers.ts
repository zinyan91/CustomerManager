import type { CustomerClassification } from './api/customerClassificationApi';

export function belongsToCredit(info?: Pick<CustomerClassification, 'HasLoan' | 'HasDeposit' | 'HasPledge'>) {
  return Boolean(info?.HasLoan || (!info?.HasDeposit && !info?.HasPledge));
}
