import { useState, useCallback } from 'react';
import type { LoanContract, CreditContract, RateAdjustmentHistoryItem } from '../types';
import { contractToFormFields, type KunnFormFields } from '../lib/kunnForm';

export function useKunnForm() {
  const [formDraft, setForm] = useState<Partial<LoanContract>>({});
  const [formHdtdNumber, setFormHdtdNumber] = useState('');
  const [formKunnNumber, setFormKunnNumber] = useState('');
  const [formCreditLimit, setFormCreditLimit] = useState('');
  const [formCreditLimitCode, setFormCreditLimitCode] = useState('');
  const [formCreditLimitAmount, setFormCreditLimitAmount] = useState('');
  const [formLoanAmount, setFormLoanAmount] = useState('');
  const [formMonthlyPrincipal, setFormMonthlyPrincipal] = useState('');
  const [formCurrentBalance, setFormCurrentBalance] = useState('');

  const [interestRateMode, setInterestRateMode] = useState<'pref' | 'base'>('pref');
  const [ratePreferential, setRatePreferential] = useState('');
  const [ratePreferentialMonths, setRatePreferentialMonths] = useState('');
  const [rateBase, setRateBase] = useState('');
  const [rateMargin, setRateMargin] = useState('');
  const [rateConditionSurcharge, setRateConditionSurcharge] = useState('0');
  const [rateFloor, setRateFloor] = useState('');
  const [rateHistory, setRateHistory] = useState<RateAdjustmentHistoryItem[]>([]);

  const [newAdjDate, setNewAdjDate] = useState('');
  const [newAdjBaseRate, setNewAdjBaseRate] = useState('');
  const [newAdjMargin, setNewAdjMargin] = useState('');
  const [newAdjPenalty, setNewAdjPenalty] = useState('');
  const [newAdjReason, setNewAdjReason] = useState('');

  const [formCollateralIds, setFormCollateralIds] = useState<number[]>([]);

  const applyFormFields = useCallback((fields: KunnFormFields) => {
    setFormHdtdNumber(fields.hdtdNumber);
    setFormKunnNumber(fields.kunnNumber);
    setForm(fields.contract);
    setFormCreditLimit(fields.creditLimit);
    setFormCreditLimitCode(fields.creditLimitCode);
    setFormCreditLimitAmount(fields.creditLimitAmount);
    setFormLoanAmount(fields.loanAmount);
    setFormMonthlyPrincipal(fields.monthlyPrincipal);
    setFormCurrentBalance(fields.currentBalance);
    setRatePreferential(fields.ratePreferential);
    setRatePreferentialMonths(fields.ratePreferentialMonths);
    setRateBase(fields.rateBase);
    setRateMargin(fields.rateMargin);
    setRateFloor(fields.rateFloor);
    setInterestRateMode(fields.rateMode);
    setRateConditionSurcharge(fields.conditionSurcharge);
    setRateHistory(fields.rateHistory);
    setNewAdjDate('');
    setNewAdjBaseRate('');
    setNewAdjMargin('');
    setNewAdjPenalty('');
    setNewAdjReason('');
    setFormCollateralIds(fields.collateralIds);
  }, []);

  const populateForm = useCallback((c: LoanContract, ccs: CreditContract[] = []) => {
    applyFormFields(contractToFormFields(c, ccs));
  }, [applyFormFields]);

  return {
    formDraft, setForm, formHdtdNumber, setFormHdtdNumber,
    formKunnNumber, setFormKunnNumber, formCreditLimit, setFormCreditLimit,
    formCreditLimitCode, setFormCreditLimitCode, formCreditLimitAmount, setFormCreditLimitAmount,
    formLoanAmount, setFormLoanAmount, formMonthlyPrincipal, setFormMonthlyPrincipal,
    formCurrentBalance, setFormCurrentBalance, interestRateMode, setInterestRateMode,
    ratePreferential, setRatePreferential, ratePreferentialMonths, setRatePreferentialMonths,
    rateBase, setRateBase, rateMargin, setRateMargin,
    rateConditionSurcharge, setRateConditionSurcharge, rateFloor, setRateFloor,
    rateHistory, setRateHistory, newAdjDate, setNewAdjDate,
    newAdjBaseRate, setNewAdjBaseRate, newAdjMargin, setNewAdjMargin,
    newAdjPenalty, setNewAdjPenalty, newAdjReason, setNewAdjReason,
    formCollateralIds, setFormCollateralIds, applyFormFields, populateForm,
  };
}
