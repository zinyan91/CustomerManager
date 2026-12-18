import { contractParties } from '../../../../lib/dossier';
import { Coins } from 'lucide-react';
import { buildLoanContractHtml } from '../../../../lib/documentHtml';
import type { DocTemplate, DossierCommon } from '../types';

export interface LoanContractSpecific {
  loanAmount: string;
  loanPurpose: string;
  paymentMethod: string;
  location: string;
}

export const DEFAULT_LOAN_CONTRACT_SPECIFIC: LoanContractSpecific = {
  loanAmount: '',
  loanPurpose: 'Tiêu dùng cá nhân',
  paymentMethod: 'Chuyển khoản hoặc tiền mặt',
  location: '',
};

export const loanContractTemplate: DocTemplate<LoanContractSpecific> = {
  id: 'loan_contract',
  label: 'Giấy Vay Tiền',
  icon: Coins,
  specificDefaults: DEFAULT_LOAN_CONTRACT_SPECIFIC,
  buildHtml: (common: DossierCommon, s: LoanContractSpecific) =>
    buildLoanContractHtml({
      ...contractParties(common),
      contractDate: common.contractDate,
      location: s.location,
      loanAmount: s.loanAmount || common.totalAmount,
      loanPurpose: s.loanPurpose,
      startDate: common.startDate,
      endDate: common.endDate,
      paymentMethod: s.paymentMethod,
    }),
};
