import { useState } from 'react';
import { calculateSavingsDeposit, getVietbankDepositRates } from '../lib/savingsDeposit';
import type { TenorUnit } from '../lib/stkPledge';
import { formatMoneyInput, parseMoneyInput, todayIso } from '../lib/utils';
import { useVietbankDepositRates } from './useVietbankDepositRates';

function parseRate(value: string): number {
  const text = value.trim();
  return /^\d+(?:[.,]\d*)?$/.test(text) ? Number(text.replace(',', '.')) : NaN;
}

export function useSavingsDeposit(compare: boolean) {
  const [amount, setAmount] = useState('');
  const [start, setStart] = useState(todayIso);
  const [tenor, setTenor] = useState('12');
  const [unit, setUnit] = useState<TenorUnit>('thang');
  const [rateA, setRateA] = useState('');
  const [rateB, setRateB] = useState('');
  const [useVietbank, setUseVietbank] = useState(false);
  const [selectedRateId, setSelectedRateId] = useState('');
  const { tiers, error, loading } = useVietbankDepositRates(useVietbank ? start : '');
  const vietbankRates = getVietbankDepositRates(tiers, Number(tenor), unit);
  const selectedRate = vietbankRates.find(option => String(option.id) === selectedRateId)
    ?? (vietbankRates.length === 1 ? vietbankRates[0] : undefined);
  const firstRate = useVietbank ? selectedRate?.rate ?? NaN : parseRate(rateA);
  const result = calculateSavingsDeposit(
    parseMoneyInput(amount), start, Number(tenor), unit,
    compare ? [firstRate, parseRate(rateB)] : [firstRate],
  );

  return {
    amount, setAmount: (value: string) => setAmount(formatMoneyInput(value)),
    start, setStart, tenor, setTenor, unit, setUnit, rateA, setRateA, rateB, setRateB, result,
    useVietbank, setUseVietbank, vietbankRates, selectedRate, setSelectedRateId, error, loading,
  };
}
