import { useMemo, useState } from 'react';
import { buildSavingsOffers } from '../lib/savingsOffers';
import { CHANNEL_LABELS } from '../lib/rateQuote';
import { formatMoneyInput, parseMoneyInput, todayIso } from '../lib/utils';
import { useVietbankDepositRates } from './useVietbankDepositRates';

const OFFER_GROUPS = [
  { channel: 'online', title: CHANNEL_LABELS.online, requiresCasa: false },
  { channel: 'quay', title: CHANNEL_LABELS.quay, requiresCasa: false },
  { channel: 'quay', title: 'Tiết kiệm phong tỏa CASA', requiresCasa: true },
] as const;

export function useSavingsOffers() {
  const [amountText, setAmountText] = useState('');
  const [existingText, setExistingText] = useState('');
  const [start, setStart] = useState(todayIso);
  const amount = parseMoneyInput(amountText);
  const existing = parseMoneyInput(existingText);
  const { tiers, documentNumber, loading, error } = useVietbankDepositRates(start);
  const offers = useMemo(() => buildSavingsOffers(tiers, amount, start, existing), [tiers, amount, start, existing]);
  const ready = amount > 0 && Boolean(start) && !loading && !error;
  const groups = OFFER_GROUPS.map(({ channel, title, requiresCasa }) => {
    const rows = offers.filter(offer =>
      offer.channel === CHANNEL_LABELS[channel] && offer.requiresCasa === requiresCasa,
    );
    return {
      channel, title, rows,
      bestRate: rows.reduce((best, offer) => Math.max(best, offer.rate), 0),
    };
  }).filter(group => group.rows.length > 0);

  return {
    amountText, setAmountText: (value: string) => setAmountText(formatMoneyInput(value)),
    existingText, setExistingText: (value: string) => setExistingText(formatMoneyInput(value)),
    start, setStart, ready, loading, error, groups, documentNumber,
  };
}
